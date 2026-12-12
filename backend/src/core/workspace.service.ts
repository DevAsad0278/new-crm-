import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { ApiError, AuditService, TenantContext } from '../common';
import { isValidPermission } from '../common/permission-catalog';
import { PrismaService } from '../prisma/prisma.service';
import {
  serializeAuditEvent,
  serializeEntitlement,
  serializeInvitation,
  serializeMember,
  serializeOrganizationSummary,
  serializeRole,
  serializeSubscriptionDetail,
} from './core.mappers';
import {
  CreateInvitationDto,
  CreateRoleDto,
  UpdateInvitationDto,
  UpdateMemberDto,
  UpdateRoleDto,
  UpdateSettingsDto,
} from './dto/workspace.dto';
import { OverviewStatsService } from './overview-stats.service';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly overviewStats: OverviewStatsService,
  ) {}

  async getContext(tenant: TenantContext) {
    const [org, seatCount, sub] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: tenant.org.id },
        include: { owner: { select: { name: true, email: true } } },
      }),
      this.prisma.membership.count({
        where: { organizationId: tenant.org.id, status: 'active' },
      }),
      this.prisma.subscription.findUnique({
        where: { organizationId: tenant.org.id },
        include: { plan: true, entitlements: true },
      }),
    ]);

    if (!org) throw ApiError.notFound('Organization not found.');

    const { membershipId: _mid, department: _dept, ...membership } = tenant.membership;

    return {
      organization: serializeOrganizationSummary(org, seatCount),
      membership,
      entitlements: (sub?.entitlements ?? []).map(serializeEntitlement),
      subscription: sub ? serializeSubscriptionDetail(sub) : null,
      isDemo: false,
    };
  }

  async getOverview(tenant: TenantContext) {
    const [pendingInvites, recentActivity, moduleStats] = await Promise.all([
      this.prisma.invitation.count({
        where: { organizationId: tenant.org.id, status: 'pending', expiresAt: { gt: new Date() } },
      }),
      this.prisma.auditEvent.findMany({
        where: { organizationId: tenant.org.id },
        orderBy: { timestamp: 'desc' },
        take: 6,
      }),
      this.overviewStats.getStats(tenant.org.id),
    ]);

    return {
      pendingInvites,
      pendingApprovals: moduleStats.pendingApprovals,
      recentActivity: recentActivity.map(serializeAuditEvent),
      stats: moduleStats.stats,
    };
  }

  async updateSettings(tenant: TenantContext, dto: UpdateSettingsDto) {
    const data: Record<string, any> = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.legalName !== undefined) data.legalName = dto.legalName.trim();
    if (dto.industry !== undefined) data.industry = dto.industry.trim();
    if (dto.orgType !== undefined) data.orgType = dto.orgType;
    if (dto.country !== undefined) data.country = dto.country.trim();
    if (dto.timezone !== undefined) data.timezone = dto.timezone.trim();
    if (dto.locale !== undefined) data.locale = dto.locale.trim();
    if (dto.currency !== undefined) data.currency = dto.currency.trim();
    if (dto.dateFormat !== undefined) data.dateFormat = dto.dateFormat.trim();
    if (dto.logoText !== undefined) data.logoText = dto.logoText.trim();

    const [updated, seatCount] = await Promise.all([
      this.prisma.organization.update({
        where: { id: tenant.org.id },
        data,
        include: { owner: { select: { name: true, email: true } } },
      }),
      this.prisma.membership.count({
        where: { organizationId: tenant.org.id, status: 'active' },
      }),
    ]);

    await this.audit.logTenant(tenant, 'workspace.settings.updated', updated.name);
    return { organization: serializeOrganizationSummary(updated, seatCount) };
  }

  async listPeople(tenant: TenantContext) {
    const rows = await this.prisma.membership.findMany({
      where: { organizationId: tenant.org.id },
      include: {
        user: { select: { name: true, email: true, title: true } },
        roles: { include: { role: { select: { id: true, name: true } } } },
      },
      orderBy: { joinedAt: 'asc' },
    });
    return { items: rows.map(serializeMember) };
  }

  async updateMember(tenant: TenantContext, memberId: string, dto: UpdateMemberDto) {
    const member = await this.prisma.membership.findFirst({
      where: { id: memberId, organizationId: tenant.org.id },
      include: {
        user: { select: { name: true, email: true, title: true } },
        roles: { include: { role: { select: { id: true, name: true } } } },
      },
    });
    if (!member) throw ApiError.notFound('Member not found.');

    if (dto.status === 'deactivated' && member.userId === tenant.user.id) {
      throw ApiError.validation('You cannot deactivate your own membership.');
    }

    const currentlyOwner = member.roles.some((r) => r.role.name === 'Organization Owner');
    const removingOwnerRole = dto.roles !== undefined && !dto.roles.includes('Organization Owner');
    const deactivatingOwner = dto.status === 'deactivated';

    if (currentlyOwner && (removingOwnerRole || deactivatingOwner)) {
      const otherOwners = await this.prisma.membership.count({
        where: {
          organizationId: tenant.org.id,
          status: 'active',
          id: { not: member.id },
          roles: { some: { role: { name: 'Organization Owner' } } },
        },
      });
      if (otherOwners === 0) {
        throw ApiError.validation('Cannot remove or deactivate the last Organization Owner.');
      }
    }

    let targetRoles: { id: string; name: string }[] | undefined;
    if (dto.roles !== undefined) {
      const uniqueNames = [...new Set(dto.roles.map((r) => r.trim()).filter(Boolean))];
      if (uniqueNames.length === 0) {
        throw ApiError.validation('At least one role must be assigned.', { roles: 'Select at least one role.' });
      }
      targetRoles = await this.prisma.role.findMany({
        where: { organizationId: tenant.org.id, name: { in: uniqueNames } },
        select: { id: true, name: true },
      });
      if (targetRoles.length !== uniqueNames.length) {
        throw ApiError.validation('One or more specified roles do not exist in this organization.', {
          roles: 'Invalid role name.',
        });
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.status !== undefined || dto.department !== undefined) {
        await tx.membership.update({
          where: { id: member.id },
          data: {
            ...(dto.status !== undefined ? { status: dto.status } : {}),
            ...(dto.department !== undefined ? { department: dto.department.trim() } : {}),
          },
        });
      }
      if (targetRoles) {
        await tx.membershipRole.deleteMany({ where: { membershipId: member.id } });
        await tx.membershipRole.createMany({
          data: targetRoles.map((r) => ({ membershipId: member.id, roleId: r.id })),
        });
      }
      return tx.membership.findUniqueOrThrow({
        where: { id: member.id },
        include: {
          user: { select: { name: true, email: true, title: true } },
          roles: { include: { role: { select: { id: true, name: true } } } },
        },
      });
    });

    await this.audit.logTenant(tenant, 'workspace.member.updated', `${updated.user.name} (${updated.user.email})`);
    return { member: serializeMember(updated) };
  }

  private validatePermissions(permissions: string[] | undefined) {
    if (!permissions) return [];
    const invalid = permissions.filter((p) => !isValidPermission(p));
    if (invalid.length > 0) {
      throw ApiError.validation(`Invalid permission key(s): ${invalid.join(', ')}`, {
        permissions: `Unknown permission key: ${invalid[0]}`,
      });
    }
    return [...new Set(permissions)];
  }

  async listRoles(tenant: TenantContext) {
    const roles = await this.prisma.role.findMany({
      where: { organizationId: tenant.org.id },
      include: { _count: { select: { members: true } } },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });
    return { items: roles.map(serializeRole) };
  }

  async createRole(tenant: TenantContext, dto: CreateRoleDto) {
    const name = dto.name.trim();
    const existing = await this.prisma.role.findUnique({
      where: { organizationId_name: { organizationId: tenant.org.id, name } },
    });
    if (existing) {
      throw ApiError.validation('A role with this name already exists.', { name: 'Role name already exists.' });
    }

    const permissions = this.validatePermissions(dto.permissions);
    const created = await this.prisma.role.create({
      data: {
        organizationId: tenant.org.id,
        name,
        description: dto.description?.trim() || 'Custom organization role',
        isSystem: false,
        permissions,
      },
      include: { _count: { select: { members: true } } },
    });

    await this.audit.logTenant(tenant, 'workspace.role.created', created.name);
    return { role: serializeRole(created) };
  }

  async updateRole(tenant: TenantContext, roleId: string, dto: UpdateRoleDto) {
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, organizationId: tenant.org.id },
    });
    if (!role) throw ApiError.notFound('Role not found.');

    if (role.name === 'Organization Owner' || role.isSystem) {
      throw ApiError.denied('System roles cannot be modified.');
    }

    const data: Record<string, any> = {};
    if (dto.name !== undefined) {
      const nextName = dto.name.trim();
      if (nextName !== role.name) {
        const dup = await this.prisma.role.findUnique({
          where: { organizationId_name: { organizationId: tenant.org.id, name: nextName } },
        });
        if (dup) {
          throw ApiError.validation('A role with this name already exists.', { name: 'Role name already exists.' });
        }
      }
      data.name = nextName;
    }
    if (dto.description !== undefined) data.description = dto.description.trim();
    if (dto.permissions !== undefined) data.permissions = this.validatePermissions(dto.permissions);

    const updated = await this.prisma.role.update({
      where: { id: role.id },
      data,
      include: { _count: { select: { members: true } } },
    });

    await this.audit.logTenant(tenant, 'workspace.role.updated', updated.name);
    return { role: serializeRole(updated) };
  }

  async listInvitations(tenant: TenantContext) {
    const items = await this.prisma.invitation.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { sentAt: 'desc' },
    });
    return { items: items.map(serializeInvitation) };
  }

  async createInvitation(tenant: TenantContext, dto: CreateInvitationDto) {
    const email = dto.email.trim().toLowerCase();

    const existingMember = await this.prisma.membership.findFirst({
      where: {
        organizationId: tenant.org.id,
        user: { email },
      },
    });
    if (existingMember) {
      throw ApiError.validation('This email already belongs to a member of this organization.', {
        email: 'Already a workspace member.',
      });
    }

    const existingPending = await this.prisma.invitation.findFirst({
      where: {
        organizationId: tenant.org.id,
        email,
        status: 'pending',
        expiresAt: { gt: new Date() },
      },
    });
    if (existingPending) {
      throw ApiError.validation('A pending invitation already exists for this email.', {
        email: 'Pending invitation already exists.',
      });
    }

    const requestedRoles = dto.roles?.length ? [...new Set(dto.roles.map((r) => r.trim()).filter(Boolean))] : ['Employee'];
    const foundRoles = await this.prisma.role.findMany({
      where: { organizationId: tenant.org.id, name: { in: requestedRoles } },
      select: { name: true },
    });
    if (foundRoles.length !== requestedRoles.length) {
      throw ApiError.validation('One or more specified roles do not exist in this organization.', {
        roles: 'Invalid role specified.',
      });
    }

    const token = randomBytes(24).toString('hex');
    const tokenHash = sha256(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const created = await this.prisma.invitation.create({
      data: {
        organizationId: tenant.org.id,
        email,
        invitedById: tenant.user.id,
        invitedByName: tenant.user.name,
        roles: requestedRoles,
        department: dto.department?.trim() || undefined,
        status: 'pending',
        token,
        tokenHash,
        expiresAt,
      },
    });

    await this.audit.logTenant(tenant, 'workspace.invitation.created', email);
    return { invitation: serializeInvitation(created) };
  }

  async updateInvitation(tenant: TenantContext, id: string, dto: UpdateInvitationDto) {
    const inv = await this.prisma.invitation.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!inv) throw ApiError.notFound('Invitation not found.');

    if (inv.status === 'accepted') {
      throw ApiError.validation('Accepted invitations cannot be modified.');
    }

    if (dto.status === 'revoked') {
      const updated = await this.prisma.invitation.update({
        where: { id: inv.id },
        data: { status: 'revoked' },
      });
      await this.audit.logTenant(tenant, 'workspace.invitation.revoked', inv.email);
      return { invitation: serializeInvitation(updated) };
    }

    // Resend: generate new token + 7-day expiry
    const token = randomBytes(24).toString('hex');
    const tokenHash = sha256(token);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const updated = await this.prisma.invitation.update({
      where: { id: inv.id },
      data: {
        status: 'pending',
        token,
        tokenHash,
        sentAt: now,
        expiresAt,
      },
    });
    await this.audit.logTenant(tenant, 'workspace.invitation.resent', inv.email);
    return { invitation: serializeInvitation(updated) };
  }
}
