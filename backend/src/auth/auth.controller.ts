import { Body, Controller, forwardRef, Get, HttpCode, HttpStatus, Inject, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { LiveGateway } from '../live/live.gateway';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(forwardRef(() => LiveGateway))
    private readonly liveGateway: LiveGateway,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login using Rental API credentials and obtain 15-min JWT' })
  @ApiResponse({ status: 200, description: 'JWT token issued successfully' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto.email, loginDto.password);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user identity from active token' })
  @ApiResponse({ status: 200, description: 'User profile decoded from JWT' })
  getProfile(@Request() req: any) {
    return req.user;
  }

  @Get('preferences')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get saved user preferences (theme, lang, carAlerts)' })
  async getPreferences(@Request() req: any) {
    return this.authService.getPreferences(req.user.id);
  }

  @Patch('preferences')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save/merge user preferences in MongoDB' })
  async updatePreferences(@Request() req: any, @Body() body: Record<string, any>) {
    const updated = await this.authService.updatePreferences(req.user.id, body || {});
    this.liveGateway.emitPreferencesUpdated(req.user.id, updated);
    return updated;
  }
}
