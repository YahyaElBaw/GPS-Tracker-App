import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsNumber, IsString, Max, Min } from 'class-validator';

export class IngestPositionDto {
  @ApiProperty({ example: 'device-101', description: 'Hardware tracker or OBD-II device ID' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiProperty({ example: 33.5731, description: 'Latitude between -90 and 90' })
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @ApiProperty({ example: -7.5898, description: 'Longitude between -180 and 180' })
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @ApiProperty({ example: 45.5, description: 'Speed in km/h' })
  @IsNumber()
  @Min(0)
  speed: number;

  @ApiProperty({ example: 120, description: 'Heading in degrees (0 - 360)' })
  @IsNumber()
  @Min(0)
  @Max(360)
  heading: number;

  @ApiProperty({ example: true, description: 'Engine ignition status' })
  @IsBoolean()
  ignition: boolean;

  @ApiProperty({ example: '2026-10-29T15:30:00.000Z', description: 'ISO 8601 position timestamp' })
  @IsString()
  @IsNotEmpty()
  timestamp: string;
}
