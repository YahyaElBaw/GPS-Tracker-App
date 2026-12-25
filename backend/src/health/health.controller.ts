import { Controller, Get, Query, Res, BadRequestException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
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
      const s = p.status || p;
      const lastSuccessMs = s.lastSuccessAt ? new Date(s.lastSuccessAt).getTime() : null;
      const stale =
        Boolean(p.running) &&
        (lastSuccessMs === null || now - lastSuccessMs > STALE_PROVIDER_MS);
      return {
        running: Boolean(p.running),
        lastPollAt: s.lastPollAt ?? null,
        lastSuccessAt: s.lastSuccessAt ?? null,
        lastError: s.lastError ?? null,
        matchedCount: s.matchedCount ?? 0,
        totalCount: s.totalCount ?? 0,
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

  @Get('tts')
  @ApiOperation({ summary: 'External TTS audio proxy for vehicle alert speaker' })
  async tts(
    @Query('lang') rawLang: string,
    @Query('text') rawText: string,
    @Res() res: Response,
  ) {
    const lang = ['fr', 'en', 'ar'].includes((rawLang || '').toLowerCase())
      ? rawLang.toLowerCase()
      : 'fr';
    const text = (rawText || '').trim().slice(0, 160);
    if (!text) {
      throw new BadRequestException('text query parameter is required');
    }

    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(lang)}&client=tw-ob&q=${encodeURIComponent(text)}`;
    const upstream = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Referer: 'https://translate.google.com/',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      res.status(502).send('TTS upstream error');
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  }
}
