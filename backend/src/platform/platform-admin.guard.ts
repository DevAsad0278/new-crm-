import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ApiError } from '../common/api-error';

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const user = req.user;
    if (!user) throw ApiError.unauthenticated();
    if (!user.isPlatformAdmin) {
      throw ApiError.denied('Platform Super Admin privileges are required to access /platform.');
    }
    return true;
  }
}
