import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** Route needs no session. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const REQUIRE_MODULE = 'requireModule';
/** Class-level: tenant must have an active/trialing/past_due entitlement for this module (ModuleKey). */
export const RequireModule = (moduleKey: string) => SetMetadata(REQUIRE_MODULE, moduleKey);

export const REQUIRE_PERMS = 'requirePerms';
/** Class- or handler-level: caller needs ANY of these permissions. Handler-level overrides class-level. */
export const Perm = (...permissions: string[]) => SetMetadata(REQUIRE_PERMS, permissions);

/** Authenticated user (set by AuthGuard). */
export const CurrentUser = createParamDecorator((_d, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user);
/** Resolved tenant context (set by TenantGuard). */
export const Tenant = createParamDecorator((_d, ctx: ExecutionContext): TenantContext => ctx.switchToHttp().getRequest().tenant);

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  title: string;
  avatarInitials: string;
  isPlatformAdmin: boolean;
}

export interface TenantContext {
  org: { id: string; slug: string; name: string; status: string; currency: string; timezone: string; logoText: string | null; country: string };
  membership: {
    organizationId: string;
    userId: string;
    membershipId: string | null; // null for platform-admin support access without membership
    roles: string[];
    permissions: string[];
    departmentIds?: string[];
    department: string;
    lmsRole?: string;
    tasksRole?: string;
    receptionRole?: string;
    hrRole?: string;
  };
  user: AuthUser;
}
