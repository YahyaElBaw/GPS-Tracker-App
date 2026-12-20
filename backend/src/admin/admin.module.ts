import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { RentalApiModule } from '../rental-api/rental-api.module';
import { TrackingModule } from '../tracking/tracking.module';

@Module({
  imports: [RentalApiModule, TrackingModule],
  controllers: [AdminController],
})
export class AdminModule {}
