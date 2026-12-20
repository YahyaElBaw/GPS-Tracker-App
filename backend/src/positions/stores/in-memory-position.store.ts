import { Injectable } from '@nestjs/common';
import { PositionStore } from '../interfaces/position-store.interface';
import { CarPosition } from '../interfaces/position.interface';

@Injectable()
export class InMemoryPositionStore implements PositionStore {
  private readonly store = new Map<string, CarPosition>();

  upsert(carId: string, position: CarPosition): void {
    this.store.set(carId, position);
  }

  get(carId: string): CarPosition | null {
    return this.store.get(carId) || null;
  }

  getAll(): Map<string, CarPosition> {
    return new Map(this.store);
  }
}
