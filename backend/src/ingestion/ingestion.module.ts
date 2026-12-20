import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PositionsModule } from '../positions/positions.module';
import { RentalApiModule } from '../rental-api/rental-api.module';
import { LiveModule } from '../live/live.module';
import { IngestionService } from './ingestion.service';
import { IngestionController } from './ingestion.controller';

@Module({
  imports: [ConfigModule, PositionsModule, RentalApiModule, LiveModule],
  controllers: [IngestionController],
  providers: [IngestionService],
  exports: [IngestionService],
})
export class IngestionModule {}
