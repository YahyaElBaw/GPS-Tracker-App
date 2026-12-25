import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RentalApiClient } from '../rental-api/rental-api.client';
import { PositionsService } from '../positions/positions.service';
import { LiveGateway } from '../live/live.gateway';
import { CarPosition } from '../positions/interfaces/position.interface';
import {
  TraciVehicle,
  TraciRealTimeRecord,
} from './interfaces/traci.interface';
import {
  AdaptivePollConfig,
  ErrorBackoffTracker,
  ProviderActivityTracker,
  buildCarLookupMaps,
  findMatchingCar,
  isValidGpsCoordinates,
  normalizePlate,
  parseUtcGpsTimestamp,
  processNormalizedPositionsBatch,
} from './tracking.utils';

@Injectable()
export class TraciPollerService implements OnModuleInit, OnModuleDestroy {
  private static readonly BASE_PATH = '/ws_rimtrack_all';
  private static readonly VEHICLE_CACHE_TTL_MS = 10 * 60 * 1000;
  private static readonly FETCH_TIMEOUT_MS = 10000;

  private readonly logger = new Logger(TraciPollerService.name);
  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;
  private readonly pollConfig: AdaptivePollConfig;
  private readonly allowedPlates: Set<string>;
  private readonly activity = new ProviderActivityTracker();
  private readonly backoff = new ErrorBackoffTracker();

  private token: string | null = null;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private inFlight = false;
  private plateByDevice = new Map<string, { plate: string; imei?: string }>();
  private lastVehiclesRefresh = 0;
  private lastMismatchLogAt = 0;

  public status = {
    lastPollAt: null as Date | null,
    lastSuccessAt: null as Date | null,
    lastError: null as string | null,
    matchedCount: 0,
    totalCount: 0,
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly rentalApiClient: RentalApiClient,
    private readonly positionsService: PositionsService,
    private readonly liveGateway: LiveGateway,
  ) {
    this.baseUrl = (
      this.configService.get<string>('TRACI_URL') || 'https://traci.tn'
    ).replace(/\/+$/, '');
    this.username = this.configService.get<string>('TRACI_USER', '');
    this.password = this.configService.get<string>('TRACI_PASS', '');

    const activeInterval = parseInt(
      this.configService.get<string>('GPS_POLL_INTERVAL_MS', '10000'),
      10,
    );
    const activeMs = isNaN(activeInterval) || activeInterval < 1000 ? 10000 : activeInterval;

    const parkedInterval = parseInt(
      this.configService.get<string>('GPS_POLL_PARKED_INTERVAL_MS', '15000'),
      10,
    );
    const parkedMs =
      isNaN(parkedInterval) || parkedInterval < activeMs
        ? Math.max(15000, activeMs)
        : parkedInterval;

    const idleInterval = parseInt(
      this.configService.get<string>('GPS_POLL_IDLE_INTERVAL_MS', '60000'),
      10,
    );
    const idleMs =
      isNaN(idleInterval) || idleInterval < parkedMs
        ? Math.max(60000, parkedMs)
        : idleInterval;

    const sweepInterval = parseInt(
      this.configService.get<string>('GPS_FULL_SWEEP_INTERVAL_MS', '45000'),
      10,
    );
    const sweepMs = isNaN(sweepInterval) || sweepInterval < activeMs ? 45000 : sweepInterval;

    this.pollConfig = {
      activeIntervalMs: activeMs,
      parkedIntervalMs: parkedMs,
      idleIntervalMs: idleMs,
      fullSweepIntervalMs: sweepMs,
    };

    const rawPlates = this.configService.get<string>('TRACI_PLATES', '');
    this.allowedPlates = new Set(
      rawPlates
        .split(',')
        .map((p) => normalizePlate(p))
        .filter(Boolean),
    );
  }

  onModuleInit() {
    if (!this.username || !this.password) {
      this.logger.log('TRACI_USER/TRACI_PASS not configured - Traci poller disabled');
      this.status.lastError = 'Not configured';
      return;
    }

    this.logger.log(
      `Initializing Traci GPS poller on ${this.baseUrl} (active: ${this.pollConfig.activeIntervalMs}ms, parked: ${this.pollConfig.parkedIntervalMs}ms, idle: ${this.pollConfig.idleIntervalMs}ms)`,
    );
    this.liveGateway.onFirstClientConnect(() => this.wakeUp());
    this.start();
  }

  onModuleDestroy() {
    this.stop();
  }

  start() {
    if (this.running) return;
    if (!this.username || !this.password) return;

    this.running = true;
    this.scheduleNext(1000);
    this.logger.log(
      `Traci poller started (active: ${this.pollConfig.activeIntervalMs}ms, parked: ${this.pollConfig.parkedIntervalMs}ms, idle: ${this.pollConfig.idleIntervalMs}ms)`,
    );
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
      this.logger.log('Traci poller stopped');
    }
    this.inFlight = false;
  }

  get isRunning(): boolean {
    return this.running;
  }

  private scheduleNext(delayMs?: number) {
    if (!this.running) return;
    if (this.timer) {
      clearTimeout(this.timer);
    }
    const baseDelay =
      delayMs ??
      this.activity.getNextDelay(
        this.liveGateway.hasConnectedClients(),
        this.pollConfig,
      );
    const nextDelay =
      delayMs !== undefined
        ? baseDelay
        : Math.max(baseDelay, this.backoff.currentDelayMs);
    this.timer = setTimeout(async () => {
      await this.poll();
      this.scheduleNext();
    }, nextDelay);
  }

  private wakeUp() {
    if (!this.running || this.inFlight) return;
    this.scheduleNext(50);
  }

  private async login(): Promise<string | null> {
    try {
      const res = await fetch(
        `${this.baseUrl}${TraciPollerService.BASE_PATH}/signin`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: this.username,
            password: this.password,
          }),
          signal: AbortSignal.timeout(TraciPollerService.FETCH_TIMEOUT_MS),
        },
      );
      if (!res.ok) {
        this.logger.error(`Traci signin failed (${res.status})`);
        return null;
      }
      const data = (await res.json()) as { token?: string };
      this.token = data.token ?? null;
      return this.token;
    } catch (err: any) {
      this.logger.error(`Traci signin error: ${err.message || String(err)}`);
      return null;
    }
  }

  private async authorizedFetch(path: string): Promise<Response | null> {
    if (!this.token) await this.login();
    if (!this.token) return null;

    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(TraciPollerService.FETCH_TIMEOUT_MS),
    });

    if (res.status === 401) {
      this.token = null;
      if (await this.login()) {
        return fetch(`${this.baseUrl}${path}`, {
          headers: { Authorization: `Bearer ${this.token}` },
          signal: AbortSignal.timeout(TraciPollerService.FETCH_TIMEOUT_MS),
        });
      }
      return null;
    }
    return res;
  }

  private async refreshVehicleMap(): Promise<boolean> {
    const vehRes = await this.authorizedFetch(
      `${TraciPollerService.BASE_PATH}/vehicules/minify`,
    );
    if (!vehRes || !vehRes.ok) {
      this.status.lastError = `vehicles fetch failed (${vehRes?.status ?? 'no response'})`;
      return false;
    }

    const vehicles = (await vehRes.json()) as TraciVehicle[];
    const nextMap = new Map<string, { plate: string; imei?: string }>();
    for (const v of vehicles) {
      if (v.idDevice == null) continue;
      const imeiMatch = /IMEI[:\s]*(\d+)/i.exec(v.markBoitier || '');
      nextMap.set(String(v.idDevice), {
        plate: v.matricule || '',
        imei: imeiMatch ? imeiMatch[1] : undefined,
      });
    }
    this.plateByDevice = nextMap;
    this.lastVehiclesRefresh = Date.now();
    return true;
  }

  async poll(): Promise<void> {
    if (this.inFlight) return;
    this.inFlight = true;
    const startedAt = Date.now();
    this.status.lastPollAt = new Date();

    try {
      if (
        this.plateByDevice.size === 0 ||
        Date.now() - this.lastVehiclesRefresh > TraciPollerService.VEHICLE_CACHE_TTL_MS
      ) {
        const ok = await this.refreshVehicleMap();
        if (!ok && this.plateByDevice.size === 0) {
          const waitMs = this.backoff.recordFailure();
          this.logger.warn(`[traci] Vehicle map fetch failed in ${Date.now() - startedAt}ms; backoff ${waitMs}ms`);
          return;
        }
      }

      const rtRes = await this.authorizedFetch(
        `${TraciPollerService.BASE_PATH}/realTimeRecords`,
      );
      if (!rtRes || !rtRes.ok) {
        this.status.lastError = `realtime fetch failed (${rtRes?.status ?? 'no response'})`;
        const waitMs = this.backoff.recordFailure();
        this.logger.warn(`[traci] ${this.status.lastError} in ${Date.now() - startedAt}ms; backoff ${waitMs}ms`);
        return;
      }

      const records = (await rtRes.json()) as TraciRealTimeRecord[];
      const allCars = await this.rentalApiClient.getCars();
      const carMaps = buildCarLookupMaps(allCars);
      const batchPositions: CarPosition[] = [];

      let matched = 0;
      const unmatchedSample: string[] = [];
      for (const rec of records) {
        const lat = Number(rec.coordinate?.lat);
        const lng = Number(rec.coordinate?.lng);
        if (!isValidGpsCoordinates(lat, lng)) continue;

        const timestamp = parseUtcGpsTimestamp(rec.recordTime);
        if (!timestamp) continue;

        const devKey = String(rec.idDevice);
        const devInfo = this.plateByDevice.get(devKey);
        if (!devInfo) {
          if (unmatchedSample.length < 4) unmatchedSample.push(`id=${devKey}(no-veh)`);
          continue;
        }

        const normalizedPlate = normalizePlate(devInfo.plate);
        const devImei = devInfo.imei ? String(devInfo.imei).trim() : '';

        const car =
          findMatchingCar(carMaps, devImei, normalizedPlate, devInfo.plate) ||
          findMatchingCar(carMaps, devKey, '');
        if (!car) {
          if (unmatchedSample.length < 4) {
            unmatchedSample.push(`id=${devKey},plate=${devInfo.plate},imei=${devImei}`);
          }
          continue;
        }
        if (car.disabled) continue;

        matched += 1;
        const speed = Number(rec.speed) || 0;
        this.activity.updateCarActivity(car.id, speed);

        const heading = Number(rec.rotationAngle ?? rec.heading) || 0;
        batchPositions.push({
          carId: car.id,
          lat,
          lng,
          speed,
          heading,
          ignition: speed > 0,
          timestamp,
          receivedAt: new Date().toISOString(),
          provider: 'traci',
          imei: devImei || car.gpsImei || '',
        });
      }

      await processNormalizedPositionsBatch(
        batchPositions,
        this.positionsService,
        this.liveGateway,
      );

      this.backoff.recordSuccess();
      this.status.matchedCount = matched;
      this.status.totalCount = records.length;
      this.status.lastSuccessAt = new Date();
      this.status.lastError = null;
      if (records.length > 0 && matched === 0 && unmatchedSample.length > 0 && Date.now() - this.lastMismatchLogAt > 300000) {
        this.lastMismatchLogAt = Date.now();
        this.logger.warn(`[traci] 0/${records.length} matched; sample: ${unmatchedSample.join(' | ')}`);
      }
    } catch (err: any) {
      this.status.lastError = err.message || String(err);
      const waitMs = this.backoff.recordFailure();
      this.logger.error(
        `[traci] Poll error after ${Date.now() - startedAt}ms: ${this.status.lastError} (backoff ${waitMs}ms)`,
      );
    } finally {
      this.inFlight = false;
    }
  }
}

