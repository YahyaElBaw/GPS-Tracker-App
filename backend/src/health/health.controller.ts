import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TrackingService } from '../tracking/tracking.service';

const STALE_PROVIDER_MS = 5 * 60 * 1000;

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly trackingService: TrackingService) {}

  @Get()
  @ApiOperation({ summary: 'Application health and readiness check' })
  @ApiResponse({ status: 200, description: 'Service is healthy' })
  check() {
    const raw = this.trackingService.getStatus() as any;
    const now = Date.now();

    const formatProvider = (p: any) => {
      if (!p) return null;
      const lastSuccessMs = p.lastSuccessAt ? new Date(p.lastSuccessAt).getTime() : null;
      const stale =
        Boolean(p.running) &&
        (lastSuccessMs === null || now - lastSuccessMs > STALE_PROVIDER_MS);
      return {
        running: Boolean(p.running),
        lastPollAt: p.lastPollAt ?? null,
        lastSuccessAt: p.lastSuccessAt ?? null,
        lastError: p.lastError ?? null,
        matchedCount: p.matchedCount ?? 0,
        totalCount: p.totalCount ?? 0,
        staleAlert: stale,
      };
    };

    const providers = {
      winnou: formatProvider(raw?.winnou),
      traci: formatProvider(raw?.traci),
    };

    return {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      service: 'gps-tracker-backend',
      providers,
    };
  }
}
