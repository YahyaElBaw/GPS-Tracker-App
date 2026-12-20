jest.mock('@nestjs/mongoose', () => ({
  InjectModel: () => () => {},
  Prop: () => () => {},
  Schema: () => () => {},
  SchemaFactory: { createForClass: () => ({}) },
  MongooseModule: {
    forRootAsync: () => ({ module: class {} }),
    forFeature: () => ({ module: class {} }),
  },
}));

import { Test, TestingModule } from '@nestjs/testing';
import { CarsService } from './cars.service';
import { RentalApiClient } from '../rental-api/rental-api.client';
import { PositionsService } from '../positions/positions.service';
import { Role } from '../common/roles.enum';
import { RentalCar } from '../rental-api/interfaces/rental-car.interface';

describe('CarsService - Role-Based Filtering', () => {
  let service: CarsService;

  const mockCars: RentalCar[] = [
    {
      id: 'car-1',
      plate: '1111-A-1',
      brand: 'Renault',
      model: 'Clio',
      trackerId: 'dev-1',
      assignedAgentId: 'agent-1',
      currentRenterUserId: 'customer-1',
    },
    {
      id: 'car-2',
      plate: '2222-B-2',
      brand: 'Peugeot',
      model: '208',
      trackerId: 'dev-2',
      assignedAgentId: 'agent-1',
    },
    {
      id: 'car-3',
      plate: '3333-C-3',
      brand: 'Dacia',
      model: 'Duster',
      trackerId: 'dev-3',
      assignedAgentId: 'agent-2',
      currentRenterUserId: 'customer-2',
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CarsService,
        {
          provide: RentalApiClient,
          useValue: {
            getCars: jest.fn().mockResolvedValue(mockCars),
            getCarById: jest.fn((id: string) => Promise.resolve(mockCars.find((c) => c.id === id) || null)),
          },
        },
        {
          provide: PositionsService,
          useValue: {
            getAllPositions: jest.fn().mockResolvedValue(new Map()),
            getPosition: jest.fn().mockResolvedValue(null),
            computeStatus: jest.fn().mockReturnValue('offline'),
          },
        },
      ],
    }).compile();

    service = module.get<CarsService>(CarsService);
  });

  describe('filterCarsByRole', () => {
    it('Admin role: should see all fleet cars', () => {
      const adminUser = {
        id: 'admin-1',
        role: Role.ADMIN,
      };

      const result = service.filterCarsByRole(mockCars, adminUser);
      expect(result).toHaveLength(3);
      expect(result.map((c) => c.id)).toEqual(['car-1', 'car-2', 'car-3']);
    });

    it('Agent role: should only see cars assigned to this agent', () => {
      const agentUser = {
        id: 'agent-1',
        role: Role.AGENT,
        assignedCarIds: ['car-1', 'car-2'],
      };

      const result = service.filterCarsByRole(mockCars, agentUser);
      expect(result).toHaveLength(2);
      expect(result.map((c) => c.id)).toEqual(['car-1', 'car-2']);
    });

    it('Customer role: should only see the car currently rented', () => {
      const customerUser = {
        id: 'customer-1',
        role: Role.CUSTOMER,
        activeRentedCarId: 'car-1',
      };

      const result = service.filterCarsByRole(mockCars, customerUser);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('car-1');
      expect(result[0].plate).toBe('1111-A-1');
    });

    it('Customer role without active contract: should see 0 cars', () => {
      const inactiveCustomer = {
        id: 'customer-99',
        role: Role.CUSTOMER,
      };

      const result = service.filterCarsByRole(mockCars, inactiveCustomer);
      expect(result).toHaveLength(0);
    });

    it('Unknown / unauthorized role: should return an empty array', () => {
      const guestUser = {
        id: 'guest-1',
        role: 'guest',
      };

      const result = service.filterCarsByRole(mockCars, guestUser);
      expect(result).toHaveLength(0);
    });
  });

  describe('isCarVisibleToUser', () => {
    it('should allow admin to see any car', () => {
      expect(service.isCarVisibleToUser(mockCars[0], { id: 'admin-1', role: Role.ADMIN })).toBe(true);
      expect(service.isCarVisibleToUser(mockCars[2], { id: 'admin-1', role: Role.ADMIN })).toBe(true);
    });

    it('should allow agent to see only assigned cars', () => {
      const agent = { id: 'agent-1', role: Role.AGENT, assignedCarIds: ['car-1'] };
      expect(service.isCarVisibleToUser(mockCars[0], agent)).toBe(true);
      expect(service.isCarVisibleToUser(mockCars[2], agent)).toBe(false);
    });

    it('should allow customer to see only their rented car', () => {
      const customer = { id: 'customer-1', role: Role.CUSTOMER, activeRentedCarId: 'car-1' };
      expect(service.isCarVisibleToUser(mockCars[0], customer)).toBe(true);
      expect(service.isCarVisibleToUser(mockCars[1], customer)).toBe(false);
    });
  });
});
