import { Body, Controller, Get, HttpCode, Param, Patch, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { AuthUser, CurrentUser, Public } from '../common';
import { AuthService } from './auth.service';
import {
  AcceptInviteDto,
  ForgotPasswordDto,
  OnboardingDto,
  ResetPasswordDto,
  SignInDto,
  UpdateMeDto,
} from './dto/auth.dto';

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  private setSessionCookie(res: Response, token: string) {
    const cookieName = this.config.get('SESSION_COOKIE', 'mw_session');
    const ttlDays = Number(this.config.get('SESSION_TTL_DAYS', '7'));
    res.cookie(cookieName, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('NODE_ENV', 'development') === 'production',
      path: '/',
      maxAge: ttlDays * 24 * 60 * 60 * 1000,
    });
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('auth/sign-in')
  @HttpCode(200)
  async signIn(@Body() dto: SignInDto, @Res({ passthrough: true }) res: Response) {
    const { token, user } = await this.auth.signIn(dto);
    this.setSessionCookie(res, token);
    return { user };
  }

  @Public()
  @Post('auth/sign-out')
  @HttpCode(200)
  signOut(@Res({ passthrough: true }) res: Response) {
    const cookieName = this.config.get('SESSION_COOKIE', 'mw_session');
    res.clearCookie(cookieName, { path: '/' });
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('auth/forgot-password')
  @HttpCode(200)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Post('auth/reset-password')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Public()
  @Get('auth/invitations/:token')
  getInvitation(@Param('token') token: string) {
    return this.auth.getInvitationByToken(token);
  }

  @Public()
  @Post('auth/accept-invite')
  @HttpCode(200)
  async acceptInvite(@Body() dto: AcceptInviteDto, @Res({ passthrough: true }) res: Response) {
    const { token, ok, redirectSlug } = await this.auth.acceptInvite(dto);
    this.setSessionCookie(res, token);
    return { ok, redirectSlug };
  }

  @Post('onboarding')
  onboarding(@CurrentUser() user: AuthUser, @Body() dto: OnboardingDto) {
    return this.auth.onboarding(user.id, dto);
  }

  @Get('me')
  getMe(@CurrentUser() user: AuthUser) {
    return this.auth.getMe(user.id);
  }

  @Patch('me')
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto) {
    return this.auth.updateMe(user.id, dto);
  }
}
