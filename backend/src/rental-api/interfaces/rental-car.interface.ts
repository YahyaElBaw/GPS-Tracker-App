export interface RentalCar {
  id: string;
  plate: string;
  brand: string;
  model: string;
  year?: number;
  color?: string;
  trackerId: string; // Used to map deviceId -> carId
  assignedAgentId?: string;
  currentRenterUserId?: string;
  fuelLevel?: number;
  statusRental?: string;
  gpsImei?: string;
  gpsProvider?: string;
  disabled?: boolean;
}
