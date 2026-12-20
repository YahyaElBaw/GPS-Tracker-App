import { CarPosition } from './position.interface';

export interface PositionStore {
  upsert(carId: string, position: CarPosition): Promise<void> | void;
  get(carId: string): Promise<CarPosition | null> | CarPosition | null;
  getAll(): Promise<Map<string, CarPosition>> | Map<string, CarPosition>;
}
