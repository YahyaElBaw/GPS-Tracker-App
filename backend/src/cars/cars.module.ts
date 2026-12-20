import { Module } from '@nestjs/common';
import { CarsController } from './cars.controller';
import { CarsService } from './cars.service';
import { RentalApiModule } from '../rental-api/rental-api.module';
import { PositionsModule } from '../positions/positions.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [RentalApiModule, PositionsModule, AuthModule],
  controllers: [CarsController],
  providers: [CarsService],
  exports: [CarsService],
})
export class CarsModule {}
