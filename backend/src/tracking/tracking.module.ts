import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RentalApiModule } from '../rental-api/rental-api.module';
import { PositionsModule } from '../positions/positions.module';
import { LiveModule } from '../live/live.module';
import { TraciPollerService } from './traci-poller.service';
import { WinnouPollerService } from './winnou-poller.service';
import { TrackingService } from './tracking.service';

@Module({
  imports: [ConfigModule, RentalApiModule, PositionsModule, LiveModule],
  providers: [TraciPollerService, WinnouPollerService, TrackingService],
  exports: [TrackingService, TraciPollerService, WinnouPollerService],
})
export class TrackingModule {}

