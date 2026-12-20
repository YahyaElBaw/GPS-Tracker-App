import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RentalApiAdapter } from './rental-api.adapter';
import { RentalApiClient } from './rental-api.client';

@Module({
  imports: [ConfigModule],
  providers: [RentalApiAdapter, RentalApiClient],
  exports: [RentalApiAdapter, RentalApiClient],
})
export class RentalApiModule {}
