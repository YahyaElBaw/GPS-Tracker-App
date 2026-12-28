import { Module, forwardRef } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PositionsModule } from '../positions/positions.module';
import { RentalApiModule } from '../rental-api/rental-api.module';
import { LiveGateway } from './live.gateway';

@Module({
  imports: [forwardRef(() => AuthModule), PositionsModule, RentalApiModule],
  providers: [LiveGateway],
  exports: [LiveGateway],
})
export class LiveModule {}
