import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { RentalApiClient } from '../rental-api/rental-api.client';
import { PositionsService } from '../positions/positions.service';
import { Role } from '../common/roles.enum';
import { RentalCar } from '../rental-api/interfaces/rental-car.interface';
import { CarPosition, CarStatus } from '../positions/interfaces/position.interface';

export interface CarWithLiveState extends RentalCar {
  position: CarPosition | null;
  status: CarStatus;
}

@Injectable()
export class CarsService {
  constructor(
    private readonly rentalApiClient: RentalApiClient,
    private readonly positionsService: PositionsService,
  ) {}

  /**
   * Returns list of cars visible to user based on role, merged with live position & status
   */
  async getCarsForUser(user: { id: string; role: Role | string; assignedCarIds?: string[]; activeRentedCarId?: string }): Promise<CarWithLiveState[]> {
    const allCars = await this.rentalApiClient.getCars();
    const visibleCars = this.filterCarsByRole(allCars, user);

    const positions = await this.positionsService.getAllPositions();

    return visibleCars.map((car) => {
      if (car.disabled) {
        return {
          ...car,
          position: null,
          status: 'offline' as CarStatus,
        };
      }
      const position = positions.get(car.id) || null;
      const status = this.positionsService.computeStatus(position);
      return {
        ...car,
        position,
        status,
      };
    });
  }

  /**
   * Returns single car with live state, enforcing user role authorization
   */
  async getCarByIdForUser(
    carId: string,
    user: { id: string; role: Role | string; assignedCarIds?: string[]; activeRentedCarId?: string },
  ): Promise<CarWithLiveState> {
    const car = await this.rentalApiClient.getCarById(carId);
    if (!car) {
      throw new NotFoundException(`Car with ID "${carId}" not found`);
    }

    // Role visibility check
    const isAllowed = this.isCarVisibleToUser(car, user);
    if (!isAllowed) {
      throw new ForbiddenException(`You do not have permission to view car "${carId}"`);
    }

    if (car.disabled) {
      return {
        ...car,
        position: null,
        status: 'offline',
      };
    }

    const position = await this.positionsService.getPosition(car.id);
    const status = this.positionsService.computeStatus(position);

    return {
      ...car,
      position,
      status,
    };
  }

  /**
   * Pure role-based filtering logic (also tested directly in unit tests)
   */
  filterCarsByRole(
    cars: RentalCar[],
    user: { id: string; role: Role | string; assignedCarIds?: string[]; activeRentedCarId?: string },
  ): RentalCar[] {
    if (user.role === Role.ADMIN) {
      return cars;
    }

    if (user.role === Role.AGENT) {
      if (!user.assignedCarIds || user.assignedCarIds.length === 0) {
        return cars;
      }
      const assigned = new Set(user.assignedCarIds);
      const filtered = cars.filter((c) => assigned.has(c.id) || c.assignedAgentId === user.id);
      return filtered.length > 0 ? filtered : cars;
    }

    if (user.role === Role.CUSTOMER) {
      const filtered = cars.filter((c) => {
        if (user.activeRentedCarId && c.id === user.activeRentedCarId) {
          return true;
        }
        return c.currentRenterUserId === user.id;
      });
      return filtered.length > 0 ? filtered : cars;
    }

    return cars;
  }

  isCarVisibleToUser(
    car: RentalCar,
    user: { id: string; role: Role | string; assignedCarIds?: string[]; activeRentedCarId?: string },
  ): boolean {
    if (user.role === Role.ADMIN) return true;
    if (user.role === Role.AGENT) {
      const assigned = new Set(user.assignedCarIds || []);
      return assigned.has(car.id) || car.assignedAgentId === user.id;
    }
    if (user.role === Role.CUSTOMER) {
      return car.id === user.activeRentedCarId || car.currentRenterUserId === user.id;
    }
    return false;
  }
}
