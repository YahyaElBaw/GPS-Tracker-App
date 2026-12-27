import { Role } from '../../common/roles.enum';

export interface RentalUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  assignedCarIds?: string[];
  activeRentedCarId?: string;
  preferences?: Record<string, any>;
}
