import { CarPosition } from '../positions/interfaces/position.interface';
import { RentalCar } from '../rental-api/interfaces/rental-car.interface';
import { PositionsService } from '../positions/positions.service';
import { LiveGateway } from '../live/live.gateway';

export const normalizePlate = (plate: string): string =>
  String(plate || '')
    .toUpperCase()
    .replace(/[\s\-_.]/g, '')
    .replace(/TUN|TU/g, 'TN');

export const plateDigits = (plate: string): string =>
  String(plate || '').replace(/\D/g, '');

export interface CarLookupMaps {
  byImei: Map<string, RentalCar>;
  byPlate: Map<string, RentalCar>;
  byPlateDigits: Map<string, RentalCar | null>;
}

/**
 * Builds O(1) lookup maps for matching GPS provider records to fleet cars.
 */
export function buildCarLookupMaps(cars: RentalCar[]): CarLookupMaps {
  const byImei = new Map<string, RentalCar>();
  const byPlate = new Map<string, RentalCar>();
  const byPlateDigits = new Map<string, RentalCar | null>();

  for (const car of cars) {
    if (car.gpsImei) {
      byImei.set(car.gpsImei.trim(), car);
    }
    if (car.trackerId) {
      const tid = car.trackerId.trim();
      if (!byImei.has(tid)) {
        byImei.set(tid, car);
      }
    }
    if (car.plate) {
      const norm = normalizePlate(car.plate);
      if (norm) {
        byPlate.set(norm, car);
      }
      const digits = plateDigits(car.plate);
      if (digits.length >= 4) {
        byPlateDigits.set(digits, byPlateDigits.has(digits) ? null : car);
      }
    }
  }

  return { byImei, byPlate, byPlateDigits };
}

export function findMatchingCar(
  maps: CarLookupMaps,
  imei: string,
  normalizedPlate: string,
  rawPlate?: string,
): RentalCar | undefined {
  if (imei) {
    const byImei = maps.byImei.get(imei);
    if (byImei) return byImei;
  }
  if (normalizedPlate) {
    const byPlate = maps.byPlate.get(normalizedPlate);
    if (byPlate) return byPlate;
  }
  const digits = plateDigits(rawPlate || normalizedPlate);
  if (digits.length >= 4) {
    const byDigits = maps.byPlateDigits.get(digits);
    if (byDigits) return byDigits;
  }
  return undefined;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function parseUtcGpsTimestamp(raw: string | number | undefined | null): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  let d: Date;
  let hasExplicitTz = false;
  if (typeof raw === 'number') {
    const numMs = raw > 0 && raw < 1e12 ? raw * 1000 : raw;
    d = new Date(numMs);
    hasExplicitTz = true;
  } else {
    const str = String(raw).trim();
    hasExplicitTz = /([zZ]|[+-]\d{2}:?\d{2})$/.test(str);
    d = new Date(/^\d+$/.test(str) ? Number(str) * (str.length <= 10 ? 1000 : 1) : str);
    if (/^\d+$/.test(str)) hasExplicitTz = true;
  }
  let ms = d.getTime();
  if (!Number.isFinite(ms)) return null;

  const now = Date.now();
  // Providers in Tunisia (UTC+1) often send naive timestamps without timezone offset.
  // On a UTC server those parse 1 hour ahead; adjust naive timestamps by -1h when needed.
  if (!hasExplicitTz && ms > now + 60_000 && ms <= now + 3_720_000) {
    ms -= 3_600_000;
    d = new Date(ms);
  }

  // Reject genuinely future dates (> 2 min ahead)
  if (ms > now + 120_000) return null;
  return d.toISOString();
}

export function isValidGpsCoordinates(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  return true;
}

/**
 * Returns true only when telemetry values meaningfully changed compared to the last cached position.
 * Rejects older timestamps and ignores GPS drift under 15m while parked.
 */
export function hasPositionChanged(
  prev: CarPosition | null,
  next: CarPosition,
): boolean {
  if (!prev) return true;

  const prevMs = new Date(prev.timestamp).getTime();
  const nextMs = new Date(next.timestamp).getTime();
  if (Number.isFinite(prevMs) && Number.isFinite(nextMs) && nextMs < prevMs) {
    return false;
  }

  const isParked = prev.speed <= 2 && next.speed <= 2;
  if (isParked) {
    const movedMeters = haversineMeters(prev.lat, prev.lng, next.lat, next.lng);
    if (movedMeters < 15 && Math.round(prev.speed) === Math.round(next.speed)) {
      return false;
    }
  }

  if (Math.abs(prev.lat - next.lat) > 1e-6) return true;
  if (Math.abs(prev.lng - next.lng) > 1e-6) return true;
  if (Math.round(prev.speed) !== Math.round(next.speed)) return true;
  if (Math.round(prev.heading ?? 0) !== Math.round(next.heading ?? 0)) return true;
  if (prev.timestamp !== next.timestamp) return true;
  return false;
}

/**
 * Broadcasts first, saves after, only when position meaningfully changed.
 */
export async function processNormalizedPosition(
  position: CarPosition,
  positionsService: PositionsService,
  liveGateway: LiveGateway,
): Promise<boolean> {
  const prev = await positionsService.getPosition(position.carId);
  if (!prev) {
    liveGateway.broadcastPositionUpdate(position);
    await positionsService.savePosition(position);
    return true;
  }

  const prevMs = new Date(prev.timestamp).getTime();
  const nextMs = new Date(position.timestamp).getTime();
  if (Number.isFinite(prevMs) && Number.isFinite(nextMs) && nextMs < prevMs) {
    return false;
  }

  const isParked = prev.speed <= 2 && position.speed <= 2;
  const movedMeters = isParked
    ? haversineMeters(prev.lat, prev.lng, position.lat, position.lng)
    : Infinity;

  if (isParked && movedMeters < 15 && Math.round(prev.speed) === Math.round(position.speed)) {
    // Ignore < 15m coordinate drift while parked, but refresh heartbeat timestamp so "last seen" and online status stay accurate
    if (Number.isFinite(nextMs) && Number.isFinite(prevMs) && nextMs > prevMs) {
      const refreshed: CarPosition = {
        ...prev,
        timestamp: position.timestamp,
        receivedAt: position.receivedAt,
      };
      liveGateway.broadcastPositionUpdate(refreshed);
      await positionsService.savePosition(refreshed);
      return true;
    }
    return false;
  }

  if (!hasPositionChanged(prev, position)) {
    return false;
  }
  liveGateway.broadcastPositionUpdate(position);
  await positionsService.savePosition(position);
  return true;
}

/**
 * Processes all normalized positions in the same batch concurrently.
 */
export async function processNormalizedPositionsBatch(
  positions: CarPosition[],
  positionsService: PositionsService,
  liveGateway: LiveGateway,
): Promise<number> {
  if (positions.length === 0) return 0;
  const results = await Promise.all(
    positions.map((pos) =>
      processNormalizedPosition(pos, positionsService, liveGateway),
    ),
  );
  return results.filter(Boolean).length;
}

export class ErrorBackoffTracker {
  private static readonly STEPS_MS = [5000, 10000, 20000, 40000, 80000, 120000];
  private failures = 0;

  recordFailure(): number {
    const idx = Math.min(this.failures, ErrorBackoffTracker.STEPS_MS.length - 1);
    this.failures += 1;
    return ErrorBackoffTracker.STEPS_MS[idx];
  }

  recordSuccess(): void {
    this.failures = 0;
  }

  get currentDelayMs(): number {
    if (this.failures === 0) return 0;
    const idx = Math.min(this.failures - 1, ErrorBackoffTracker.STEPS_MS.length - 1);
    return ErrorBackoffTracker.STEPS_MS[idx];
  }
}

export interface AdaptivePollConfig {
  activeIntervalMs: number;
  parkedIntervalMs: number;
  idleIntervalMs: number;
  fullSweepIntervalMs: number;
}

/**
 * Tracks which cars on a provider are actively moving (speed > 2 km/h)
 * and computes the optimal next poll delay.
 */
export class ProviderActivityTracker {
  private readonly activeCarIds = new Set<string>();
  private lastFullSweepAt = 0;

  updateCarActivity(carId: string, speed: number): void {
    if (speed > 2) {
      this.activeCarIds.add(carId);
    } else {
      this.activeCarIds.delete(carId);
    }
  }

  get activeCount(): number {
    return this.activeCarIds.size;
  }

  isCarActive(carId: string): boolean {
    return this.activeCarIds.has(carId);
  }

  isFullSweepDue(nowMs: number, fullSweepIntervalMs: number): boolean {
    return (
      this.activeCarIds.size === 0 ||
      this.lastFullSweepAt === 0 ||
      nowMs - this.lastFullSweepAt >= fullSweepIntervalMs
    );
  }

  markFullSweep(nowMs: number): void {
    this.lastFullSweepAt = nowMs;
  }

  getNextDelay(hasViewers: boolean, cfg: AdaptivePollConfig): number {
    if (!hasViewers) {
      return cfg.idleIntervalMs;
    }
    if (this.activeCarIds.size > 0) {
      return cfg.activeIntervalMs;
    }
    return cfg.parkedIntervalMs;
  }
}
