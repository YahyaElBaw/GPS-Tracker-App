import { Controller, Get, HttpCode, HttpStatus, Param, Post, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CarsService } from './cars.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/roles.decorator';
import { Role } from '../common/roles.enum';
import { RentalApiClient } from '../rental-api/rental-api.client';

@ApiTags('cars')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class CarsController {
  constructor(
    private readonly carsService: CarsService,
    private readonly rentalApiClient: RentalApiClient,
  ) {}

  @Get('cars')
  @Roles(Role.ADMIN, Role.AGENT, Role.CUSTOMER)
  @ApiOperation({ summary: 'Get all cars visible to current user merged with current position and status' })
  @ApiResponse({ status: 200, description: 'Filtered cars with current live position and status' })
  async getCars(@Request() req: any) {
    return this.carsService.getCarsForUser(req.user);
  }

  @Get('cars/:id')
  @Roles(Role.ADMIN, Role.AGENT, Role.CUSTOMER)
  @ApiOperation({ summary: 'Get single car details with current live position and status' })
  @ApiResponse({ status: 200, description: 'Car details with live position' })
  @ApiResponse({ status: 403, description: 'Forbidden: User not authorized to view this car' })
  @ApiResponse({ status: 404, description: 'Car not found' })
  async getCarById(@Param('id') id: string, @Request() req: any) {
    return this.carsService.getCarByIdForUser(id, req.user);
  }

  @Post('admin/refresh-cache')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Force-refresh cars in-memory cache from Rental API (Admin only)' })
  @ApiResponse({ status: 200, description: 'Cache successfully invalidated and re-fetched' })
  async refreshCarsCache() {
    return this.rentalApiClient.refreshCache();
  }

  @Post('cars/sync')
  @Roles(Role.ADMIN, Role.AGENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh fleet cars cache' })
  @ApiResponse({ status: 200, description: 'Fleet cars refreshed' })
  async syncCars(@Request() req: any) {
    await this.rentalApiClient.refreshCache();
    return this.carsService.getCarsForUser(req.user);
  }
}
