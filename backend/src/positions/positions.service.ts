import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { POSITION_STORE } from '../common/constants';
import { PositionStore } from './interfaces/position-store.interface';
import { CarPosition, CarStatus } from './interfaces/position.interface';

@Injectable()
export class PositionsService {
  private readonly onlineThresholdSec: number;

  constructor(
    @Inject(POSITION_STORE) private readonly positionStore: PositionStore,
    private readonly configService: ConfigService,
  ) {
    const threshold = parseInt(this.configService.get<string>('ONLINE_THRESHOLD_SEC', '172800'), 10);
    this.onlineThresholdSec = isNaN(threshold) ? 172800 : threshold;
  }

  getOnlineThresholdSeconds(): number {
    return this.onlineThresholdSec;
  }

  async savePosition(position: CarPosition): Promise<void> {
    await this.positionStore.upsert(position.carId, position);
  }

  async getPosition(carId: string): Promise<CarPosition | null> {
    return this.positionStore.get(carId);
  }

  async getAllPositions(): Promise<Map<string, CarPosition>> {
    return this.positionStore.getAll();
  }

  /**
   * Status is computed on read, never stored.
   * If last position is within onlineThresholdSec, car is online (moving or idle).
   * Otherwise, car is offline.
   */
  computeStatus(position: CarPosition | null, nowMs: number = Date.now()): CarStatus {
    if (!position || !position.timestamp) {
      return 'offline';
    }

    const posTime = new Date(position.timestamp).getTime();
    if (isNaN(posTime)) {
      return 'offline';
    }

    const diffSeconds = Math.max(0, (nowMs - posTime) / 1000);
    if (diffSeconds > this.onlineThresholdSec) {
      return 'offline';
    }

    // When online: moving if speed > 2 km/h, idle otherwise
    return position.speed > 2 ? 'moving' : 'idle';
  }
}
