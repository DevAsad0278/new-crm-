import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError } from './api-error';
import { REQUIRE_MODULE, REQUIRE_PERMS, TenantContext } from './decorators';
import { hasAnyPermission, isEntitlementUsable } from './permissions';

const OBSERVER_PERMS = ['workspace.people.read', 'workspace.audit.read'];

/**
 * Use on controllers mounted under `organizations/:org/...`.
 *  - resolves org by id OR slug (`:org` param)
 *  - verifies membership (platform admins without membership get read-only "Support Observer" access)
 *  - if `@RequireModule(key)` is present: org must not be suspended and entitlement must be usable
 *  - if `@Perm(...)` is present (handler overrides class): caller needs ANY of the permissions
 * Result is attached as `req.tenant` (use the `@Tenant()` param decorator).
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const user = req.user;
    if (!user) throw ApiError.unauthenticated();
    const key: string = req.params.org;
    const org = await this.prisma.organization.findFirst({
      where: { OR: [{ id: key }, { slug: key }] },
      select: { id: true, slug: true, name: true, status: true, currency: true, timezone: true, logoText: true, country: true },
    });
    if (!org) throw new ApiError(404, 'TENANT_NOT_FOUND', 'Organization workspace does not exist or could not be found.');

    const membership = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId: user.id, organizationId: org.id } },
      include: { roles: { include: { role: true } } },
    });
    if (membership && membership.status !== 'active') throw ApiError.denied('Your access to this organization has been deactivated.');
    if (!membership && !user.isPlatformAdmin) throw ApiError.denied('You are not a member of this organization.');

    const tenant: TenantContext = {
      org,
      user,
      membership: membership
        ? {
            organizationId: org.id,
            userId: user.id,
            membershipId: membership.id,
            roles: membership.roles.map((r) => r.role.name),
            permissions: [...new Set(membership.roles.flatMap((r) => r.role.permissions))],
            departmentIds: membership.departmentId ? [membership.departmentId] : undefined,
            department: membership.department,
            lmsRole: membership.lmsRole ?? undefined,
            tasksRole: membership.tasksRole ?? undefined,
            receptionRole: membership.receptionRole ?? undefined,
            hrRole: membership.hrRole ?? undefined,
          }
        : {
            organizationId: org.id,
            userId: user.id,
            membershipId: null,
            roles: ['Support Observer'],
            permissions: OBSERVER_PERMS,
            department: '',
          },
    };
    req.tenant = tenant;

    const moduleKey = this.reflector.getAllAndOverride<string | undefined>(REQUIRE_MODULE, [ctx.getClass()]);
    if (moduleKey) {
      if (org.status === 'suspended') throw new ApiError(403, 'TENANT_SUSPENDED', 'This organization workspace is currently suspended.');
      const ent = await this.prisma.moduleEntitlement.findFirst({ where: { module: moduleKey, subscription: { organizationId: org.id } } });
      if (!ent) throw new ApiError(403, 'MODULE_NOT_SUBSCRIBED', `The ${moduleKey} module is not part of this organization's subscription.`);
      if (ent.expiresAt && ent.expiresAt < new Date()) {
        throw new ApiError(403, 'MODULE_SUSPENDED', `The ${moduleKey} module entitlement is currently expired.`);
      }
      if (!isEntitlementUsable(ent.status)) throw new ApiError(403, 'MODULE_SUSPENDED', `The ${moduleKey} module entitlement is currently ${ent.status}.`);
    }

    const perms = this.reflector.getAllAndOverride<string[] | undefined>(REQUIRE_PERMS, [ctx.getHandler(), ctx.getClass()]);
    if (perms && perms.length && !hasAnyPermission(tenant.membership.permissions, perms)) throw ApiError.denied();
    return true;
  }
}
