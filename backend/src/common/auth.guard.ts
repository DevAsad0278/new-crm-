import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError } from './api-error';
import { IS_PUBLIC } from './decorators';

/** Global guard: verifies the httpOnly session cookie and attaches `req.user`. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const token = req.cookies?.[this.config.get('SESSION_COOKIE', 'mw_session')];
    if (!token) throw ApiError.unauthenticated();
    let payload: { sub: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw ApiError.unauthenticated();
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, email: true, title: true, avatarInitials: true, isPlatformAdmin: true, isActive: true },
    });
    if (!user || !user.isActive) throw ApiError.unauthenticated();
    req.user = user;
    return true;
  }
}
