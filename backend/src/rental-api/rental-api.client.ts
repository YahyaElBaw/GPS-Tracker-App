import { Injectable, Logger, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { RentalApiAdapter } from './rental-api.adapter';
import { RentalCar } from './interfaces/rental-car.interface';
import { RentalUser } from './interfaces/rental-user.interface';
import { Role } from '../common/roles.enum';
import { GPS_DB_CONNECTION } from '../database/database.module';
import { GpsCarDocument, GpsCarEntity } from '../database/schemas/gps-car.schema';
import { GpsUserDocument, GpsUserEntity } from '../database/schemas/gps-user.schema';

@Injectable()
export class RentalApiClient {
  private readonly logger = new Logger(RentalApiClient.name);
  private readonly cacheTtlMs: number;

  // In-memory cache for cars
  private carsCache: RentalCar[] | null = null;
  private cacheExpiresAt: number = 0;
  private inFlightCarsPromise: Promise<RentalCar[]> | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly adapter: RentalApiAdapter,
    @Optional()
    @InjectModel(GpsCarEntity.name, GPS_DB_CONNECTION)
    private readonly gpsCarModel?: Model<GpsCarDocument>,
    @Optional()
    @InjectModel(GpsUserEntity.name, GPS_DB_CONNECTION)
    private readonly gpsUserModel?: Model<GpsUserDocument>,
  ) {
    const ttlSeconds = parseInt(this.configService.get<string>('CARS_CACHE_TTL', '300'), 10);
    this.cacheTtlMs = (isNaN(ttlSeconds) ? 300 : ttlSeconds) * 1000;
  }

  private async ensureDbReady(): Promise<boolean> {
    const model = this.gpsUserModel || this.gpsCarModel;
    if (!model) return false;
    try {
      await Promise.race([
        model.db.asPromise(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('DB timeout')), 5000)),
      ]);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Authenticates strictly against the `gps_users` collection in MongoDB.
   */
  async login(emailOrCin: string, passwordOrPhone: string): Promise<RentalUser> {
    const identifier = (emailOrCin || '').trim().toLowerCase();
    if (!identifier || !passwordOrPhone || !this.gpsUserModel) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.ensureDbReady();

    const dbUser = await this.gpsUserModel
      .findOne({ email: identifier })
      .lean()
      .exec();

    if (!dbUser) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(passwordOrPhone, dbUser.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return {
      id: String(dbUser._id),
      email: dbUser.email,
      fullName: dbUser.fullName,
      role: dbUser.role,
      assignedCarIds: dbUser.assignedCarIds || [],
      activeRentedCarId: dbUser.activeRentedCarId,
      preferences: (dbUser as any).preferences || {},
    };
  }

  private mapGpsCarDoc(doc: any): RentalCar {
    return {
      id: doc.rentalCarId || String(doc._id),
      plate: doc.plate,
      brand: doc.brand,
      model: doc.model,
      year: doc.year || 2024,
      color: doc.color || 'White',
      trackerId: doc.trackerId || doc.gpsImei || doc.plate || doc.rentalCarId,
      currentRenterUserId: doc.currentRenterUserId || undefined,
      fuelLevel: 85,
      statusRental: doc.statusRental || 'available',
      gpsImei: doc.gpsImei || '',
      gpsProvider: doc.gpsProvider || '',
      disabled: Boolean(doc.disabled),
    };
  }

  /**
   * Returns cached car list if valid; otherwise reads from GPS DB (`gps_cars`)
   * and falls back to built-in fleet list if DB is unavailable or empty.
   */
  async getCars(): Promise<RentalCar[]> {
    const now = Date.now();
    if (this.carsCache && now < this.cacheExpiresAt) {
      return this.carsCache;
    }

    if (this.inFlightCarsPromise) {
      return this.inFlightCarsPromise;
    }

    this.inFlightCarsPromise = (async () => {
      if (this.gpsCarModel) {
        try {
          await this.ensureDbReady();
          const existingGpsCars = await this.gpsCarModel.find().lean().exec();
          if (existingGpsCars.length > 0) {
            this.carsCache = existingGpsCars.map((doc) => this.mapGpsCarDoc(doc));
            this.cacheExpiresAt = Date.now() + this.cacheTtlMs;
            return this.carsCache;
          }
        } catch (err: any) {
          this.logger.warn(`GPS DB car read skipped: ${err.message}`);
          if (this.carsCache) {
            return this.carsCache;
          }
        }
      }

      this.carsCache = this.adapter.getMockCars();
      this.cacheExpiresAt = Date.now() + this.cacheTtlMs;
      return this.carsCache;
    })();

    try {
      return await this.inFlightCarsPromise;
    } finally {
      this.inFlightCarsPromise = null;
    }
  }

  /**
   * Force cache invalidation & reload
   */
  async refreshCache(): Promise<{ count: number; refreshedAt: Date }> {
    this.carsCache = null;
    this.cacheExpiresAt = 0;
    const cars = await this.getCars();
    return {
      count: cars.length,
      refreshedAt: new Date(),
    };
  }

  /**
   * Look up car by ID
   */
  async getCarById(id: string): Promise<RentalCar | null> {
    const cars = await this.getCars();
    return cars.find((c) => c.id === id) || null;
  }

  /**
   * Look up user by ID from `gps_users` collection
   */
  async getUserById(id: string): Promise<RentalUser | null> {
    if (!this.gpsUserModel) return null;
    try {
      const dbUser = await this.gpsUserModel.findById(id).lean().exec();
      if (!dbUser) return null;
      return {
        id: String(dbUser._id),
        email: dbUser.email,
        fullName: dbUser.fullName,
        role: dbUser.role,
        assignedCarIds: dbUser.assignedCarIds || [],
        activeRentedCarId: dbUser.activeRentedCarId,
        preferences: (dbUser as any).preferences || {},
      };
    } catch {
      return null;
    }
  }

  async getUserPreferences(userId: string): Promise<Record<string, any>> {
    if (!this.gpsUserModel) return {};
    try {
      await this.ensureDbReady();
      const doc = await this.gpsUserModel.findById(userId).select('preferences').lean().exec();
      return (doc as any)?.preferences || {};
    } catch {
      return {};
    }
  }

  async updateUserPreferences(
    userId: string,
    partial: Record<string, any>,
  ): Promise<Record<string, any>> {
    if (!this.gpsUserModel) return partial || {};
    await this.ensureDbReady();
    const existing = await this.getUserPreferences(userId);
    const merged = { ...existing, ...partial };
    await this.gpsUserModel
      .updateOne({ _id: userId }, { $set: { preferences: merged } })
      .exec();
    return merged;
  }
}
