import { CarPosition } from '../positions/interfaces/position.interface';
import { RentalCar } from '../rental-api/interfaces/rental-car.interface';

export const normalizePlate = (plate: string): string =>
  String(plate || '')
    .toUpperCase()
    .replace(/[\s\-_.]/g, '');

export interface CarLookupMaps {
  byImei: Map<string, RentalCar>;
  byPlate: Map<string, RentalCar>;
}

/**
 * Builds O(1) lookup maps for matching GPS provider records to fleet cars.
 */
export function buildCarLookupMaps(cars: RentalCar[]): CarLookupMaps {
  const byImei = new Map<string, RentalCar>();
  const byPlate = new Map<string, RentalCar>();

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
    }
  }

  return { byImei, byPlate };
}

export function findMatchingCar(
  maps: CarLookupMaps,
  imei: string,
  normalizedPlate: string,
): RentalCar | undefined {
  if (imei) {
    const byImei = maps.byImei.get(imei);
    if (byImei) return byImei;
  }
  if (normalizedPlate) {
    return maps.byPlate.get(normalizedPlate);
  }
  return undefined;
}

/**
 * Returns true only when telemetry values meaningfully changed compared to the last cached position.
 * Prevents redundant DB writes and WebSocket broadcasts for stationary/unchanged vehicles.
 */
export function hasPositionChanged(
  prev: CarPosition | null,
  next: CarPosition,
): boolean {
  if (!prev) return true;
  if (Math.abs(prev.lat - next.lat) > 1e-6) return true;
  if (Math.abs(prev.lng - next.lng) > 1e-6) return true;
  if (Math.round(prev.speed) !== Math.round(next.speed)) return true;
  if (Math.round(prev.heading ?? 0) !== Math.round(next.heading ?? 0)) return true;
  if (prev.timestamp !== next.timestamp) return true;
  return false;
}

export interface AdaptivePollConfig {
  activeIntervalMs: number;
  parkedIntervalMs: number;
  idleIntervalMs: number;
  fullSweepIntervalMs: number;
}

/**
 * Tracks which cars on a provider are actively moving (speed > 2 km/h)
 * and computes the optimal next poll delay + whether a full-fleet sweep is due.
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
