export type Role = 'admin' | 'agent' | 'customer';

export type CarStatus = 'moving' | 'idle' | 'offline';

export interface RentalUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  assignedCarIds?: string[];
  activeRentedCarId?: string;
}

export interface CarPosition {
  carId: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  ignition: boolean;
  timestamp: string;
  receivedAt: string;
  provider?: string;
  imei?: string;
}

export interface CarWithLiveState {
  id: string;
  plate: string;
  brand: string;
  model: string;
  year?: number;
  color?: string;
  trackerId: string;
  assignedAgentId?: string;
  currentRenterUserId?: string;
  fuelLevel?: number;
  statusRental?: string;
  gpsImei?: string;
  gpsProvider?: string;
  position: CarPosition | null;
  status: CarStatus;
}
