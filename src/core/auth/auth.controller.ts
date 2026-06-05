import { Body, Controller, Post, UseGuards, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags, ApiHeader } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterTenantDto } from './dto/register-tenant.dto';
import { RegisterUserDto } from './dto/register-user.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TenantRequiredGuard } from '../tenancy/tenant-required.guard';
import { AuditLogTrack } from '../audit-log/decorators/audit-log.decorator';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register-tenant')
  @ApiOperation({ summary: 'Register a new Tenant/SaaS Company along with an Admin user' })
  @ApiResponse({ status: 201, description: 'Tenant and Admin onboarding completed.' })
  @ApiResponse({ status: 409, description: 'Tenant slug/name already registered.' })
  registerTenant(@Body() dto: RegisterTenantDto) {
    return this.authService.registerTenant(dto);
  }

  @Post('register')
  @UseGuards(JwtAuthGuard, TenantRequiredGuard)
  @ApiBearerAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true, description: 'Active Tenant ID' })
  @AuditLogTrack({ action: 'USER_CREATED', module: 'USER' })
  @ApiOperation({ summary: 'Register a standard user under the active tenant context' })
  @ApiResponse({ status: 201, description: 'User successfully created.' })
  @ApiResponse({ status: 400, description: 'Tenant context missing or invalid role.' })
  registerUser(@Body() dto: RegisterUserDto) {
    return this.authService.registerUser(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user credentials' })
  @ApiResponse({ status: 200, description: 'Authentication successful. Returns tokens.' })
  @ApiResponse({ status: 401, description: 'Invalid email or password.' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate JWT access token using a valid refresh token' })
  @ApiResponse({ status: 200, description: 'Tokens successfully rotated.' })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token.' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log out the current user session and revoke refresh tokens' })
  @ApiResponse({ status: 200, description: 'Logout successful.' })
  logout(@Req() req: any) {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : undefined;
    return this.authService.logout(req.user.id, token);
  }
}
