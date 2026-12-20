import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PositionStore } from '../interfaces/position-store.interface';
import { CarPosition } from '../interfaces/position.interface';
import { GPS_DB_CONNECTION } from '../../database/database.module';
import {
  GpsPositionDocument,
  GpsPositionEntity,
} from '../../database/schemas/gps-position.schema';

@Injectable()
export class MongoPositionStore implements PositionStore, OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MongoPositionStore.name);
  private readonly cache = new Map<string, CarPosition>();
  private readonly dirtyCarIds = new Set<string>();
  private readonly flushIntervalMs: number;
  private flushTimer: NodeJS.Timeout | null = null;
  private flushing = false;

  constructor(
    @InjectModel(GpsPositionEntity.name, GPS_DB_CONNECTION)
    private readonly positionModel: Model<GpsPositionDocument>,
    private readonly configService: ConfigService,
  ) {
    const interval = parseInt(
      this.configService.get<string>('POSITION_FLUSH_INTERVAL_MS', '10000'),
      10,
    );
    this.flushIntervalMs = isNaN(interval) || interval < 1000 ? 10000 : interval;
  }

  async onModuleInit(): Promise<void> {
    try {
      await Promise.race([
        this.positionModel.db.asPromise(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('DB connection timeout')), 5000),
        ),
      ]);
      const docs = await this.positionModel.find().lean().exec();
      for (const doc of docs) {
        this.cache.set(doc.carId, {
          carId: doc.carId,
          lat: doc.lat,
          lng: doc.lng,
          speed: doc.speed ?? 0,
          heading: doc.heading,
          ignition: doc.ignition,
          timestamp: doc.timestamp,
          receivedAt: doc.receivedAt,
        });
      }
      this.logger.log(`Loaded ${docs.length} saved positions from GPS database`);
    } catch (err: any) {
      this.logger.warn(`Failed to preload GPS positions from DB: ${err.message}`);
    }

    this.flushTimer = setInterval(() => {
      void this.flushDirtyPositions();
    }, this.flushIntervalMs);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flushDirtyPositions();
  }

  async upsert(carId: string, position: CarPosition): Promise<void> {
    this.cache.set(carId, position);
    this.dirtyCarIds.add(carId);
  }

  private async flushDirtyPositions(): Promise<void> {
    if (this.flushing || this.dirtyCarIds.size === 0) {
      return;
    }

    this.flushing = true;
    const carIds = Array.from(this.dirtyCarIds);
    this.dirtyCarIds.clear();

    try {
      const ops = [];
      for (const carId of carIds) {
        const position = this.cache.get(carId);
        if (!position) continue;
        ops.push({
          updateOne: {
            filter: { carId },
            update: {
              $set: {
                carId,
                lat: position.lat,
                lng: position.lng,
                speed: position.speed ?? 0,
                heading: position.heading,
                ignition: position.ignition,
                timestamp: position.timestamp,
                receivedAt: position.receivedAt,
              },
            },
            upsert: true,
          },
        });
      }

      if (ops.length > 0) {
        await this.positionModel.bulkWrite(ops, { ordered: false });
      }
    } catch (err: any) {
      for (const carId of carIds) {
        this.dirtyCarIds.add(carId);
      }
      this.logger.warn(`Failed to batch-persist ${carIds.length} positions: ${err.message}`);
    } finally {
      this.flushing = false;
    }
  }

  get(carId: string): CarPosition | null {
    return this.cache.get(carId) || null;
  }

  getAll(): Map<string, CarPosition> {
    return new Map(this.cache);
  }
}
