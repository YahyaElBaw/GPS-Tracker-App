import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IngestPositionDto } from './dto/ingest-position.dto';
import { PositionsService } from '../positions/positions.service';
import { RentalApiClient } from '../rental-api/rental-api.client';
import { LiveGateway } from '../live/live.gateway';
import { CarPosition } from '../positions/interfaces/position.interface';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);
  private readonly expectedDeviceToken: string;
  private deviceMapFallback: Record<string, string> = {};

  constructor(
    private readonly configService: ConfigService,
    private readonly positionsService: PositionsService,
    private readonly rentalApiClient: RentalApiClient,
    private readonly liveGateway: LiveGateway,
  ) {
    this.expectedDeviceToken = this.configService.get<string>('DEVICE_INGEST_TOKEN', '');

    // Parse optional fallback DEVICE_MAP env (e.g. '{"device-101":"car-001"}')
    const rawDeviceMap = this.configService.get<string>('DEVICE_MAP', '');
    if (rawDeviceMap) {
      try {
        this.deviceMapFallback = JSON.parse(rawDeviceMap);
      } catch (err: any) {
        this.logger.warn(`Failed to parse DEVICE_MAP env: ${err.message}`);
      }
    }
  }

  /**
   * Validate header token, resolve carId, validate timestamp, store, and broadcast
   */
  async ingestPosition(token: string | undefined, dto: IngestPositionDto): Promise<{ success: boolean; carId: string; status: string }> {
    // 1. Verify device authentication token
    if (!this.expectedDeviceToken || token !== this.expectedDeviceToken) {
      throw new UnauthorizedException('Invalid or missing x-device-token');
    }

    // 2. Validate timestamp (reject future timestamps and stale > 24 hours)
    const posTime = new Date(dto.timestamp).getTime();
    if (isNaN(posTime)) {
      throw new BadRequestException('Invalid timestamp format. ISO-8601 required');
    }

    const now = Date.now();
    // Reject timestamp > 60s in the future (allowing slight clock drift)
    if (posTime > now + 60000) {
      throw new BadRequestException('Timestamp cannot be in the future');
    }
    // Reject timestamp > 24 hours stale
    if (now - posTime > 24 * 60 * 60 * 1000) {
      throw new BadRequestException('Timestamp is older than 24 hours');
    }

    // 3. Resolve deviceId -> carId
    const carId = await this.resolveCarId(dto.deviceId);
    if (!carId) {
      throw new BadRequestException(`Unrecognized deviceId: ${dto.deviceId}. No matching car found.`);
    }

    // 4. Construct CarPosition
    const position: CarPosition = {
      carId,
      lat: dto.lat,
      lng: dto.lng,
      speed: dto.speed,
      heading: dto.heading,
      ignition: dto.ignition,
      timestamp: new Date(posTime).toISOString(),
      receivedAt: new Date(now).toISOString(),
    };

    // 5. Store in PositionStore
    await this.positionsService.savePosition(position);

    // 6. Broadcast over Socket.IO /live namespace
    this.liveGateway.broadcastPositionUpdate(position);

    const status = this.positionsService.computeStatus(position);
    return {
      success: true,
      carId,
      status,
    };
  }

  /**
   * Resolves deviceId to carId using cached rental cars, falling back to DEVICE_MAP
   */
  private async resolveCarId(deviceId: string): Promise<string | null> {
    const cars = await this.rentalApiClient.getCars();
    const cleanDeviceId = deviceId.trim().toLowerCase();

    const matchedCar = cars.find((c) => {
      const matchTracker = c.trackerId && c.trackerId.toLowerCase() === cleanDeviceId;
      const matchPlate = c.plate && c.plate.toLowerCase() === cleanDeviceId;
      const matchId = c.id && c.id.toLowerCase() === cleanDeviceId;
      return matchTracker || matchPlate || matchId;
    });

    if (matchedCar) {
      return matchedCar.id;
    }

    if (this.deviceMapFallback[deviceId]) {
      return this.deviceMapFallback[deviceId];
    }

    return null;
  }
}
