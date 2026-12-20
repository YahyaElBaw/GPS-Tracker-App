import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IngestionService } from './ingestion.service';
import { IngestPositionDto } from './dto/ingest-position.dto';

@ApiTags('positions')
@Controller('positions')
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ingest live position telemetry from vehicle GPS tracker' })
  @ApiHeader({
    name: 'x-device-token',
    description: 'Secret authentication token for GPS device ingestion',
    required: true,
  })
  @ApiResponse({ status: 200, description: 'Position ingested, stored, and broadcasted' })
  @ApiResponse({ status: 400, description: 'Invalid coordinates, future timestamp, or unknown device' })
  @ApiResponse({ status: 401, description: 'Missing or invalid x-device-token' })
  async ingest(
    @Headers('x-device-token') deviceToken: string,
    @Body() dto: IngestPositionDto,
  ) {
    return this.ingestionService.ingestPosition(deviceToken, dto);
  }
}
