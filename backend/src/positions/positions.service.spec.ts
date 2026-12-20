import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PositionsService } from './positions.service';
import { POSITION_STORE } from '../common/constants';
import { InMemoryPositionStore } from './stores/in-memory-position.store';
import { CarPosition } from './interfaces/position.interface';

describe('PositionsService - Online/Offline Status Logic', () => {
  let service: PositionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PositionsService,
        {
          provide: POSITION_STORE,
          useClass: InMemoryPositionStore,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: string) => {
              if (key === 'ONLINE_THRESHOLD_SEC') return '120'; // 2 minutes threshold
              return defaultValue;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<PositionsService>(PositionsService);
  });

  it('should be defined and configured with 120s threshold', () => {
    expect(service).toBeDefined();
    expect(service.getOnlineThresholdSeconds()).toBe(120);
  });

  it('should return "offline" when position is null or undefined', () => {
    expect(service.computeStatus(null)).toBe('offline');
    expect(service.computeStatus(undefined as any)).toBe('offline');
  });

  it('should return "offline" when timestamp is malformed', () => {
    const pos: CarPosition = {
      carId: 'car-1',
      lat: 33.5,
      lng: -7.6,
      speed: 50,
      heading: 90,
      ignition: true,
      timestamp: 'invalid-date',
      receivedAt: 'invalid-date',
    };
    expect(service.computeStatus(pos)).toBe('offline');
  });

  it('should return "moving" when position is fresh (< 120s) and speed > 2 km/h', () => {
    const now = 1700000000000;
    const pos: CarPosition = {
      carId: 'car-1',
      lat: 33.5,
      lng: -7.6,
      speed: 45,
      heading: 180,
      ignition: true,
      timestamp: new Date(now - 30 * 1000).toISOString(), // 30s ago
      receivedAt: new Date(now - 30 * 1000).toISOString(),
    };

    expect(service.computeStatus(pos, now)).toBe('moving');
  });

  it('should return "idle" when position is fresh (< 120s) and speed <= 2 km/h', () => {
    const now = 1700000000000;
    const pos: CarPosition = {
      carId: 'car-2',
      lat: 33.5,
      lng: -7.6,
      speed: 0,
      heading: 0,
      ignition: true,
      timestamp: new Date(now - 60 * 1000).toISOString(), // 60s ago
      receivedAt: new Date(now - 60 * 1000).toISOString(),
    };

    expect(service.computeStatus(pos, now)).toBe('idle');
  });

  it('should return "offline" when position is older than ONLINE_THRESHOLD_SEC', () => {
    const now = 1700000000000;
    const pos: CarPosition = {
      carId: 'car-3',
      lat: 33.5,
      lng: -7.6,
      speed: 80, // Even if speed is high, it is stale
      heading: 270,
      ignition: true,
      timestamp: new Date(now - 125 * 1000).toISOString(), // 125s ago (> 120s)
      receivedAt: new Date(now - 125 * 1000).toISOString(),
    };

    expect(service.computeStatus(pos, now)).toBe('offline');
  });
});
