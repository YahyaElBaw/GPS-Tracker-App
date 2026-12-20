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
   * Forwards credentials to rental API login and returns 15m internal JWT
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
      expiresIn: '15m',
    });

    return {
      accessToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
      user,
    };
  }

  async validateToken(token: string) {
    return this.jwtService.verifyAsync(token);
  }
}
