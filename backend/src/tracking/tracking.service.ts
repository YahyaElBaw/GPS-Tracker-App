import { Injectable, Logger } from '@nestjs/common';
import { TraciPollerService } from './traci-poller.service';
import { WinnouPollerService } from './winnou-poller.service';

@Injectable()
export class TrackingService {
  private readonly logger = new Logger(TrackingService.name);

  constructor(
    private readonly traciPoller: TraciPollerService,
    private readonly winnouPoller: WinnouPollerService,
  ) {}

  getStatus() {
    return {
      traci: {
        running: this.traciPoller.isRunning,
        status: this.traciPoller.status,
      },
      winnou: {
        running: this.winnouPoller.isRunning,
        status: this.winnouPoller.status,
      },
    };
  }

  async pollAll(): Promise<void> {
    await Promise.allSettled([
      this.traciPoller.poll(),
      this.winnouPoller.poll(),
    ]);
  }
}

