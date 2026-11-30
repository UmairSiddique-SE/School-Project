import { Controller, Post, Body, Get, Patch, UseGuards, HttpCode, HttpStatus, ForbiddenException, BadRequestException, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto, RegisterSchoolDto, ForgotPasswordDto, ResetPasswordDto, VerifyEmailDto, RefreshTokenDto, OnboardingPaymentDto, UpdateProfileDto, ChangePasswordDto } from './dto/auth.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PendingSchoolRegistrationService } from './pending-school-registration.service';
import { SchoolRegistrationService } from './school-registration.service';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  private readonly refreshCookieName = 'schoolos_refresh';

  private setRefreshCookie(response: Response, refreshToken: string) {
    response.cookie(this.refreshCookieName, refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/api/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  private clearRefreshCookie(response: Response) {
    response.clearCookie(this.refreshCookieName, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/api/auth',
    });
  }

  private readRefreshCookie(request: Request) {
    const cookies = String(request.headers.cookie || '');
    const match = cookies
      .split(';')
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${this.refreshCookieName}=`));
    return match ? decodeURIComponent(match.slice(match.indexOf('=') + 1)) : undefined;
  }

  constructor(
    private readonly authService: AuthService,
    private readonly pendingSchoolRegistrationService: PendingSchoolRegistrationService,
    private readonly schoolRegistrationService: SchoolRegistrationService,
  ) {}

  @Post('register-school')
  registerSchool(@Body() dto: RegisterSchoolDto) { return this.schoolRegistrationService.register(dto); }

  @Post('login') @Throttle({ default: { limit: 10, ttl: 60_000 } }) @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.login(dto);
    if (result.refreshToken) this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _refreshToken, ...safeResult } = result;
    void _refreshToken;
    return safeResult;
  }

  @Post('refresh') @HttpCode(HttpStatus.OK)
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.readRefreshCookie(request) || dto.refreshToken;
    if (!refreshToken) throw new ForbiddenException('Refresh session is missing');
    const result = await this.authService.refreshToken(refreshToken);
    if (result.refreshToken) this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _refreshToken, ...safeResult } = result;
    void _refreshToken;
    return safeResult;
  }

  @Post('logout') @HttpCode(HttpStatus.OK)
  async logout(
    @Body() dto: RefreshTokenDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.readRefreshCookie(request) || dto.refreshToken;
    if (refreshToken) await this.authService.logout(refreshToken);
    this.clearRefreshCookie(response);
    return { message: 'Logged out successfully' };
  }

  @Post('forgot-password') @Throttle({ default: { limit: 5, ttl: 60_000 } }) @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: ForgotPasswordDto) { return this.authService.forgotPassword(dto); }

  @Post('reset-password') @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto) { return this.authService.resetPassword(dto); }

  @Post('verify-email') @Throttle({ default: { limit: 8, ttl: 60_000 } }) @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.pendingSchoolRegistrationService.verify(dto.userId, dto.otp);
    if (!result) {
      throw new BadRequestException('Registration session not found. Please register again.');
    }
    if (result.refreshToken) this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _refreshToken, ...safeResult } = result;
    void _refreshToken;
    if (safeResult.user?.role === 'SCHOOL_ADMIN' && safeResult.user.activationStatus !== 'ACTIVE') {
      return { ...safeResult, message: 'Email verified successfully. Continue onboarding; school portal access remains locked until Super Admin approval.', verificationRequired: false, approvalRequired: true };
    }
    return safeResult;
  }

  @Post('resend-otp') @Throttle({ default: { limit: 3, ttl: 60_000 } }) @HttpCode(HttpStatus.OK)
  resendOtp(@Body() dto: { userId: string }) { return this.pendingSchoolRegistrationService.resend(dto.userId); }

  @Post('onboarding-payment') @UseGuards(JwtAuthGuard) @ApiBearerAuth() @HttpCode(HttpStatus.OK)
  submitOnboardingPayment(@Body() dto: OnboardingPaymentDto, @CurrentUser() user: any) { return this.authService.submitOnboardingPayment(dto, user); }

  @Get('me') @UseGuards(JwtAuthGuard) @ApiBearerAuth() @ApiOperation({ summary: 'Get current authenticated user from database' })
  me(@CurrentUser() user: any) { return this.authService.getCurrentUser(user.id); }

  @Patch('profile') @UseGuards(JwtAuthGuard) @ApiBearerAuth()
  updateProfile(@CurrentUser() user: any, @Body() dto: UpdateProfileDto) { return this.authService.updateProfile(user.id, dto); }

  @Patch('change-password') @UseGuards(JwtAuthGuard) @ApiBearerAuth()
  changePassword(@CurrentUser() user: any, @Body() dto: ChangePasswordDto) {
    if (user?.role === 'STUDENT') throw new ForbiddenException('Students cannot change their password. Please contact the School Admin.');
    return this.authService.changePassword(user.id, dto);
  }
}
