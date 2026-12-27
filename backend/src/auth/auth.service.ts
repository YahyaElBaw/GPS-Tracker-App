import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RentalApiClient } from '../rental-api/rental-api.client';
import { RentalUser } from '../rental-api/interfaces/rental-user.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly rentalApiClient: RentalApiClient,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Authenticates user and returns 7h internal JWT
   */
  async login(emailOrCin: string, passwordOrPhone: string): Promise<{ accessToken: string; expiresIn: number; user: RentalUser }> {
    const user = await this.rentalApiClient.login(emailOrCin, passwordOrPhone);

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      assignedCarIds: user.assignedCarIds || [],
      activeRentedCarId: user.activeRentedCarId || undefined,
    };

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: '7h',
    });

    return {
      accessToken,
      expiresIn: 7 * 60 * 60, // 7 hours in seconds
      user,
    };
  }

  async validateToken(token: string) {
    return this.jwtService.verifyAsync(token);
  }

  async getPreferences(userId: string): Promise<Record<string, any>> {
    return this.rentalApiClient.getUserPreferences(userId);
  }

  async updatePreferences(
    userId: string,
    partial: Record<string, any>,
  ): Promise<Record<string, any>> {
    return this.rentalApiClient.updateUserPreferences(userId, partial);
  }
}
