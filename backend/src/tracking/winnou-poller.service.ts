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
import { WinnouPositionEntry } from './interfaces/winnou.interface';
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
export class WinnouPollerService implements OnModuleInit, OnModuleDestroy {
  private static readonly FETCH_TIMEOUT_MS = 10000;

  private readonly logger = new Logger(WinnouPollerService.name);
  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;
  private readonly pollConfig: AdaptivePollConfig;
  private readonly allowedPlates: Set<string>;
  private readonly activity = new ProviderActivityTracker();
  private readonly backoff = new ErrorBackoffTracker();

  private cookie: string | null = null;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private inFlight = false;
  private plateByImei = new Map<string, string>();
  private lastPlateRefresh = 0;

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
      this.configService.get<string>('WINNOU_URL') || 'http://www.winnou.tn'
    ).replace(/\/+$/, '');
    this.username = this.configService.get<string>('WINNOU_USER', '');
    this.password = this.configService.get<string>('WINNOU_PASS', '');

    const activeInterval = parseInt(
      this.configService.get<string>('GPS_POLL_INTERVAL_MS', '10000'),
      10,
    );
    const activeMs = isNaN(activeInterval) || activeInterval < 1000 ? 10000 : activeInterval;

    const parkedInterval = parseInt(
      this.configService.get<string>('GPS_POLL_PARKED_INTERVAL_MS', '45000'),
      10,
    );
    const parkedMs =
      isNaN(parkedInterval) || parkedInterval < activeMs
        ? Math.max(45000, activeMs)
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

    const rawPlates = this.configService.get<string>('WINNOU_PLATES', '');
    this.allowedPlates = new Set(
      rawPlates
        .split(',')
        .map((p) => normalizePlate(p))
        .filter(Boolean),
    );
  }

  onModuleInit() {
    if (!this.username || !this.password) {
      this.logger.log('WINNOU_USER/WINNOU_PASS not configured - Winnou poller disabled');
      this.status.lastError = 'Not configured';
      return;
    }

    this.logger.log(
      `Initializing Winnou GPS poller on ${this.baseUrl} (active: ${this.pollConfig.activeIntervalMs}ms, parked: ${this.pollConfig.parkedIntervalMs}ms, idle: ${this.pollConfig.idleIntervalMs}ms)`,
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
    // Stagger initial poll by 2.5s so Traci and Winnou don't spike CPU together
    this.scheduleNext(2500);
    this.logger.log(
      `Winnou poller started (active: ${this.pollConfig.activeIntervalMs}ms, parked: ${this.pollConfig.parkedIntervalMs}ms, idle: ${this.pollConfig.idleIntervalMs}ms)`,
    );
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
      this.logger.log('Winnou poller stopped');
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

  private async login(): Promise<boolean> {
    try {
      const body = new URLSearchParams({
        cmd: 'login',
        username: this.username,
        password: this.password,
        remember_me: 'false',
        mobile: 'false',
      });

      const res = await fetch(`${this.baseUrl}/func/fn_connect.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        },
        body: body.toString(),
        signal: AbortSignal.timeout(WinnouPollerService.FETCH_TIMEOUT_MS),
      });

      const text = await res.text();
      const rawCookies =
        typeof (res.headers as any).getSetCookie === 'function'
          ? (res.headers as any).getSetCookie()
          : ([] as string[]);
      const session = rawCookies.length
        ? rawCookies.map((c: string) => c.split(';')[0]).join('; ')
        : res.headers.get('set-cookie')?.split(';')[0] || null;

      if (
        (text.includes('LOGIN_TRACKING') || text.includes('LOGIN_CPANEL')) &&
        session
      ) {
        this.cookie = session;
        return true;
      }

      this.logger.error(`Winnou login failed (${text.slice(0, 60)})`);
      this.cookie = null;
      return false;
    } catch (err: any) {
      this.logger.error(`Winnou login error: ${err.message || String(err)}`);
      this.cookie = null;
      return false;
    }
  }

  private async postForm(path: string, data: Record<string, string>) {
    const doFetch = () =>
      fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          ...(this.cookie ? { Cookie: this.cookie } : {}),
        },
        body: new URLSearchParams(data).toString(),
        signal: AbortSignal.timeout(WinnouPollerService.FETCH_TIMEOUT_MS),
      });

    let res = await doFetch();
    if (res.status === 401 || res.status === 403) {
      if (await this.login()) {
        res = await doFetch();
      }
    }
    return res;
  }

  private async refreshPlates() {
    try {
      const res = await this.postForm('/func/fn_settings.objects.php', {
        cmd: 'load_object_data',
      });
      if (!res.ok) return;

      const data = (await res.json()) as Record<string, any[]>;
      for (const [imei, arr] of Object.entries(data)) {
        const plate =
          Array.isArray(arr) && arr.length > 4 ? String(arr[4] ?? '') : '';
        if (plate) {
          this.plateByImei.set(imei, plate);
        }
      }
      this.lastPlateRefresh = Date.now();
      this.logger.log(`Winnou plates cached: ${this.plateByImei.size} devices`);
    } catch (err: any) {
      this.logger.warn(`Winnou plate refresh failed: ${err.message || String(err)}`);
    }
  }

  async poll(): Promise<void> {
    if (this.inFlight) return;
    this.inFlight = true;
    const startedAt = Date.now();
    this.status.lastPollAt = new Date();

    try {
      if (!this.cookie && !(await this.login())) {
        this.status.lastError = 'login failed';
        const waitMs = this.backoff.recordFailure();
        this.logger.warn(`[winnou] Poll failed (login failed) in ${Date.now() - startedAt}ms; backoff ${waitMs}ms`);
        return;
      }

      if (Date.now() - this.lastPlateRefresh > 10 * 60 * 1000) {
        void this.refreshPlates();
      }

      const res = await this.postForm('/func/fn_objects.php', {
        cmd: 'load_object_data',
      });

      if (!res.ok) {
        this.status.lastError = `realtime fetch failed (${res.status})`;
        const waitMs = this.backoff.recordFailure();
        this.logger.warn(`[winnou] ${this.status.lastError} in ${Date.now() - startedAt}ms; backoff ${waitMs}ms`);
        return;
      }

      const text = await res.text();
      let records: Record<string, WinnouPositionEntry>;
      try {
        records = JSON.parse(text);
      } catch {
        this.cookie = null;
        this.status.lastError = 'non-JSON response (session expired)';
        const waitMs = this.backoff.recordFailure();
        this.logger.warn(`[winnou] ${this.status.lastError} in ${Date.now() - startedAt}ms; backoff ${waitMs}ms`);
        return;
      }

      const allCars = await this.rentalApiClient.getCars();
      const carMaps = buildCarLookupMaps(allCars);
      const batchPositions: CarPosition[] = [];
      let matched = 0;
      let total = 0;

      for (const [imei, obj] of Object.entries(records)) {
        const entry = obj?.d?.[0];
        if (!entry) continue;

        const lat = Number(entry[2]);
        const lng = Number(entry[3]);
        if (!isValidGpsCoordinates(lat, lng)) continue;

        const timestamp = parseUtcGpsTimestamp(entry[0]);
        if (!timestamp) continue;

        total += 1;
        const plate = this.plateByImei.get(imei) ?? '';
        const normalizedPlate = normalizePlate(plate);
        const cleanImei = String(imei).trim();

        const car = findMatchingCar(carMaps, cleanImei, normalizedPlate);
        if (!car || car.disabled) continue;

        matched += 1;
        const speed = Number(entry[6]) || 0;
        this.activity.updateCarActivity(car.id, speed);

        const heading = Number(entry[5]) || 0;
        batchPositions.push({
          carId: car.id,
          lat,
          lng,
          speed,
          heading,
          ignition: speed > 0,
          timestamp,
          receivedAt: new Date().toISOString(),
          provider: 'winnou',
          imei: cleanImei || car.gpsImei || '',
        });
      }

      await processNormalizedPositionsBatch(
        batchPositions,
        this.positionsService,
        this.liveGateway,
      );

      this.backoff.recordSuccess();
      this.status.matchedCount = matched;
      this.status.totalCount = total;
      this.status.lastSuccessAt = new Date();
      this.status.lastError = null;
    } catch (err: any) {
      this.status.lastError = err.message || String(err);
      const waitMs = this.backoff.recordFailure();
      this.logger.error(
        `[winnou] Poll error after ${Date.now() - startedAt}ms: ${this.status.lastError} (backoff ${waitMs}ms)`,
      );
    } finally {
      this.inFlight = false;
    }
  }
}

