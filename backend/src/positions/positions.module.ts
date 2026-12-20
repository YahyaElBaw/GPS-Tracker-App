import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { POSITION_STORE } from '../common/constants';
import { MongoPositionStore } from './stores/mongo-position.store';
import { PositionsService } from './positions.service';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: POSITION_STORE,
      useClass: MongoPositionStore,
    },
    PositionsService,
  ],
  exports: [POSITION_STORE, PositionsService],
})
export class PositionsModule {}
