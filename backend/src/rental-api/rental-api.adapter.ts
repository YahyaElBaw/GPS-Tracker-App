import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Role } from '../common/roles.enum';
import { RentalUser } from './interfaces/rental-user.interface';
import { RentalCar } from './interfaces/rental-car.interface';

/**
 * Single Mapper/Adapter for external rental app JSON data.
 * All translations from external rental payloads to internal entities happen here.
 */
@Injectable()
export class RentalApiAdapter {
  constructor(@Optional() private readonly configService?: ConfigService) {}
  /**
   * Translates external user JSON to internal RentalUser
   */
  mapUser(raw: any): RentalUser {
    if (!raw) return null;

    let role = Role.CUSTOMER;
    const rawRole = (raw.role || raw.type || '').toString().toLowerCase();
    if (rawRole.includes('admin') || rawRole.includes('super')) {
      role = Role.ADMIN;
    } else if (rawRole.includes('agent') || rawRole.includes('staff') || rawRole.includes('employee') || rawRole.includes('user')) {
      role = Role.ADMIN;
    } else {
      role = Role.CUSTOMER;
    }

    return {
      id: raw.id || raw._id || String(raw.userId || ''),
      email: raw.email || raw.username || raw.cin || '',
      fullName: raw.name || raw.fullName || `${raw.firstName || ''} ${raw.lastName || ''}`.trim() || 'Rental User',
      role,
      assignedCarIds: Array.isArray(raw.assignedCars)
        ? raw.assignedCars.map((c: any) => (typeof c === 'string' ? c : c.id || c._id))
        : raw.assignedCarIds || [],
      activeRentedCarId: raw.activeContract?.carId || raw.currentRental?.carId || raw.activeRentedCarId || undefined,
    };
  }

  /**
   * Translates external car JSON to internal RentalCar
   */
  mapCar(raw: any): RentalCar {
    if (!raw) return null;

    const carId = raw.id || raw._id || String(raw.carId || '');
    const plate = raw.matricule || raw.plate || raw.registration || 'UNKNOWN-PLATE';
    const trackerId = raw.gpsImei || raw.trackerId || raw.gpsDeviceId || raw.imei || raw.deviceId || plate || carId;

    return {
      id: carId,
      plate,
      brand: raw.brand || raw.marque || 'Unknown Brand',
      model: raw.model || raw.modele || 'Unknown Model',
      year: raw.annee || raw.year || (raw.departureDate ? new Date(raw.departureDate).getFullYear() : 2024),
      color: raw.color || raw.couleur || 'White',
      trackerId,
      assignedAgentId: raw.assignedAgentId || raw.agentId || undefined,
      currentRenterUserId: raw.currentContract?.clientId || raw.currentRenterUserId || raw.rentedTo || undefined,
      fuelLevel: raw.fuelLevel ?? raw.carburant ?? 85,
      statusRental: raw.status || (raw.isAvailable ? 'available' : 'rented'),
      gpsImei: raw.gpsImei || raw.imei || '',
      gpsProvider: raw.gpsProvider || raw.provider || '',
    };
  }

  /**
   * Default mock dataset used when RENTAL_API_URL is unset or during local testing
   */
  getMockUsers(): RentalUser[] {
    const adminEmail = this.configService?.get<string>('DEFAULT_ADMIN_EMAIL', 'admin@rental.com') || 'admin@rental.com';
    const adminName = this.configService?.get<string>('DEFAULT_ADMIN_NAME', 'System Administrator') || 'System Administrator';
    const agentEmail = this.configService?.get<string>('DEFAULT_AGENT_EMAIL', 'agent@rental.com') || 'agent@rental.com';
    const agentName = this.configService?.get<string>('DEFAULT_AGENT_NAME', 'Agent Fleet Manager') || 'Agent Fleet Manager';
    const customerEmail = this.configService?.get<string>('DEFAULT_CUSTOMER_EMAIL', 'customer@rental.com') || 'customer@rental.com';
    const customerName = this.configService?.get<string>('DEFAULT_CUSTOMER_NAME', 'Customer User') || 'Customer User';

    return [
      {
        id: 'usr-admin-1',
        email: adminEmail,
        fullName: adminName,
        role: Role.ADMIN,
      },
      {
        id: 'usr-agent-1',
        email: agentEmail,
        fullName: agentName,
        role: Role.AGENT,
        assignedCarIds: ['car-001', 'car-002', 'car-003'],
      },
      {
        id: 'usr-customer-1',
        email: customerEmail,
        fullName: customerName,
        role: Role.CUSTOMER,
        activeRentedCarId: 'car-001',
      },
    ];
  }

  getMockCars(): RentalCar[] {
    const candidates = [
      resolve(__dirname, 'fleet-seed.json'),
      resolve(__dirname, '../../src/rental-api/fleet-seed.json'),
      resolve(process.cwd(), 'src/rental-api/fleet-seed.json'),
    ];
    for (const filePath of candidates) {
      if (existsSync(filePath)) {
        const raw = JSON.parse(readFileSync(filePath, 'utf8')) as any[];
        return raw.map((car) => ({
          id: car.rentalCarId || car.id,
          plate: car.plate,
          brand: car.brand,
          model: car.model,
          year: car.year || 2026,
          color: car.color || '#ffffff',
          trackerId: car.trackerId || car.gpsImei || car.plate,
          currentRenterUserId: car.currentRenterUserId || undefined,
          fuelLevel: 85,
          statusRental: car.statusRental || 'available',
          gpsImei: car.gpsImei || '',
          gpsProvider: car.gpsProvider || '',
        }));
      }
    }
    return [];
  }
}
