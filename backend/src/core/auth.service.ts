import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { ApiError, AuditService } from '../common';
import { PrismaService } from '../prisma/prisma.service';
import { serializeInvitation, serializeOrganizationSummary, serializeSessionUser } from './core.mappers';
import { AcceptInviteDto, OnboardingDto, ResetPasswordDto, SignInDto, UpdateMeDto } from './dto/auth.dto';

const MODULE_PRICES: Record<string, number> = {
  hr: 49,
  payroll: 59,
  crm: 49,
  lms: 79,
  recruitment: 39,
  equipment: 35,
  reception: 35,
  staff_tasks: 39,
  finance: 59,
};

function initialsFor(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'U';
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `org-${randomBytes(3).toString('hex')}`
  );
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  private async loadUserWithMemberships(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { status: 'active' },
          include: {
            organization: { select: { id: true, slug: true, name: true, industry: true, status: true } },
            roles: { include: { role: { select: { name: true } } } },
          },
        },
      },
    });
  }

  async signIn(dto: SignInDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          where: { status: 'active' },
          include: {
            organization: { select: { id: true, slug: true, name: true, industry: true, status: true } },
            roles: { include: { role: { select: { name: true } } } },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw ApiError.unauthenticated('Invalid email or password.');
    }

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      throw ApiError.unauthenticated('Invalid email or password.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = await this.jwt.signAsync({ sub: user.id });
    return { token, user: serializeSessionUser(user) };
  }

  async getMe(userId: string) {
    const user = await this.loadUserWithMemberships(userId);
    if (!user || !user.isActive) {
      throw ApiError.unauthenticated();
    }
    return { user: serializeSessionUser(user) };
  }

  async updateMe(userId: string, dto: UpdateMeDto) {
    const data: Record<string, any> = {};
    if (dto.name !== undefined) {
      data.name = dto.name.trim();
      data.avatarInitials = initialsFor(dto.name);
    }
    if (dto.title !== undefined) {
      data.title = dto.title.trim();
    }
    if (Object.keys(data).length > 0) {
      await this.prisma.user.update({ where: { id: userId }, data });
    }
    return this.getMe(userId);
  }

  async forgotPassword(emailRaw: string) {
    const email = emailRaw.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    let devResetToken: string | undefined;

    if (user && user.isActive) {
      const token = randomBytes(24).toString('hex');
      const tokenHash = sha256(token);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await this.prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });

      const appUrl = this.config.get('APP_URL', 'http://localhost:3000');
      this.logger.log(`Password reset link for ${user.email}: ${appUrl}/auth/reset-password?token=${token}`);
      if (this.config.get('NODE_ENV', 'development') !== 'production') {
        devResetToken = token;
      }
    }

    return {
      ok: true,
      message: 'If an account exists for that email address, reset instructions have been sent.',
      ...(devResetToken ? { devResetToken } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = sha256(dto.token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.usedAt || record.expiresAt <= new Date() || !record.user.isActive) {
      throw ApiError.validation('This password reset link has expired or was already used.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return { ok: true };
  }

  private async findValidInvitation(token: string) {
    const tokenHash = sha256(token);
    const inv = await this.prisma.invitation.findFirst({
      where: { OR: [{ tokenHash }, { token }] },
      include: { organization: true },
    });

    if (!inv) {
      throw ApiError.notFound('Invitation not found.');
    }
    if (inv.status === 'revoked') {
      throw new ApiError(410, 'ACCESS_DENIED', 'This invitation has been revoked by the organization administrator.');
    }
    if (inv.status === 'expired' || inv.expiresAt <= new Date()) {
      if (inv.status === 'pending') {
        await this.prisma.invitation.update({ where: { id: inv.id }, data: { status: 'expired' } });
      }
      throw new ApiError(410, 'NOT_FOUND', 'This invitation has expired. Contact your workspace administrator.');
    }
    if (inv.status === 'accepted') {
      throw new ApiError(410, 'VALIDATION_ERROR', 'This invitation has already been accepted.');
    }
    return inv;
  }

  async getInvitationByToken(token: string) {
    const inv = await this.findValidInvitation(token);
    return {
      invitation: serializeInvitation(inv),
      organizationName: inv.organization.name,
      organizationSlug: inv.organization.slug,
    };
  }

  async acceptInvite(dto: AcceptInviteDto) {
    const inv = await this.findValidInvitation(dto.token);
    const email = inv.email.trim().toLowerCase();

    let user = await this.prisma.user.findUnique({ where: { email } });
    if (user) {
      const ok = await bcrypt.compare(dto.password, user.passwordHash);
      if (!ok) {
        throw ApiError.validation(
          'An account with this email already exists. Please enter your existing password to join this workspace.',
          { password: 'Incorrect password for existing account.' },
        );
      }
    } else {
      const passwordHash = await bcrypt.hash(dto.password, 10);
      user = await this.prisma.user.create({
        data: {
          name: dto.name.trim(),
          email,
          passwordHash,
          avatarInitials: initialsFor(dto.name),
          emailVerified: true,
        },
      });
    }

    const roleRows = await this.prisma.role.findMany({
      where: { organizationId: inv.organizationId, name: { in: inv.roles } },
    });
    const fallbackRole =
      roleRows.length > 0
        ? roleRows
        : await this.prisma.role.findMany({
            where: { organizationId: inv.organizationId, name: 'Employee' },
            take: 1,
          });

    await this.prisma.$transaction(async (tx) => {
      const membership = await tx.membership.upsert({
        where: { userId_organizationId: { userId: user!.id, organizationId: inv.organizationId } },
        update: {
          status: 'active',
          department: inv.department ?? undefined,
          lastActiveAt: new Date(),
        },
        create: {
          userId: user!.id,
          organizationId: inv.organizationId,
          title: user!.title || 'Team Member',
          department: inv.department ?? '',
          status: 'active',
        },
      });

      for (const r of fallbackRole) {
        await tx.membershipRole.upsert({
          where: { membershipId_roleId: { membershipId: membership.id, roleId: r.id } },
          update: {},
          create: { membershipId: membership.id, roleId: r.id },
        });
      }

      await tx.invitation.update({
        where: { id: inv.id },
        data: { status: 'accepted' },
      });
    });

    await this.audit.log({
      organizationId: inv.organizationId,
      organizationName: inv.organization.name,
      actor: { id: user.id, name: user.name },
      actorRole: inv.roles[0] ?? 'Member',
      action: 'workspace.invitation.accepted',
      target: email,
    });

    const token = await this.jwt.signAsync({ sub: user.id });
    return { token, ok: true, redirectSlug: inv.organization.slug };
  }

  async onboarding(userId: string, dto: OnboardingDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw ApiError.unauthenticated();

    const planId = dto.planId || 'plan_professional';
    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) {
      throw ApiError.validation('Selected plan does not exist.', { planId: 'Invalid plan selected.' });
    }

    const baseSlug = slugify(dto.name);
    let slug = baseSlug;
    let suffix = 2;
    while (await this.prisma.organization.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const selectedModules = dto.modules?.length ? [...new Set(dto.modules)] : ['hr', 'staff_tasks'];
    const monthlyTotal = selectedModules.reduce((sum, key) => sum + (MODULE_PRICES[key] ?? 39), 0);
    const now = new Date();
    const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const inviteExpiry = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const org = await this.prisma.$transaction(async (tx) => {
      const createdOrg = await tx.organization.create({
        data: {
          slug,
          name: dto.name.trim(),
          legalName: dto.legalName?.trim() || dto.name.trim(),
          industry: dto.industry?.trim() || 'Services',
          orgType: dto.orgType || 'business',
          country: dto.country || 'United States',
          timezone: dto.timezone || 'America/New_York',
          currency: dto.currency || 'USD',
          logoText: dto.name.trim().slice(0, 2).toUpperCase(),
          seatLimit: plan.seatLimit,
          storageLimitGb: plan.storageLimitGb,
          ownerId: user.id,
        },
        include: { owner: { select: { name: true, email: true } } },
      });

      const ownerRole = await tx.role.create({
        data: {
          organizationId: createdOrg.id,
          name: 'Organization Owner',
          description: 'Full access across all organization modules, settings, and billing.',
          isSystem: true,
          permissions: ['*'],
        },
      });

      await tx.role.createMany({
        data: [
          {
            organizationId: createdOrg.id,
            name: 'Organization Admin',
            description: 'Administrative access across workspace settings, people, and subscribed modules.',
            isSystem: true,
            permissions: [
              'workspace.*',
              'hr.*',
              'payroll.*',
              'crm.*',
              'lms.*',
              'recruitment.*',
              'equipment.*',
              'reception.*',
              'staff_tasks.*',
              'finance.*',
            ],
          },
          {
            organizationId: createdOrg.id,
            name: 'Department Manager',
            description: 'Manage team operations, leave approvals, and task reviews.',
            isSystem: false,
            permissions: [
              'workspace.people.read',
              'hr.employee.read',
              'hr.leave.approve',
              'staff_tasks.task.read',
              'staff_tasks.task.create',
              'staff_tasks.task.update',
              'staff_tasks.task.assign',
              'staff_tasks.task.approve',
            ],
          },
          {
            organizationId: createdOrg.id,
            name: 'Employee',
            description: 'Standard workspace member access.',
            isSystem: false,
            permissions: [
              'workspace.people.read',
              'hr.employee.read',
              'payroll.payslip.self',
              'lms.course.read',
              'staff_tasks.task.read',
              'staff_tasks.task.update',
              'finance.expense.submit',
            ],
          },
        ],
      });

      const membership = await tx.membership.create({
        data: {
          userId: user.id,
          organizationId: createdOrg.id,
          title: user.title || 'Owner',
          department: 'Executive',
          status: 'active',
          lmsRole: 'admin',
          tasksRole: 'admin',
          receptionRole: 'admin',
          hrRole: 'admin',
        },
      });

      await tx.membershipRole.create({
        data: { membershipId: membership.id, roleId: ownerRole.id },
      });

      const sub = await tx.subscription.create({
        data: {
          organizationId: createdOrg.id,
          planId: plan.id,
          status: 'trialing',
          billingInterval: 'monthly',
          currency: createdOrg.currency,
          monthlyTotal,
          currentPeriodStart: now,
          currentPeriodEnd: trialEnd,
          seatLimit: plan.seatLimit,
          storageLimitGb: plan.storageLimitGb,
        },
      });

      for (const mod of selectedModules) {
        await tx.moduleEntitlement.create({
          data: {
            subscriptionId: sub.id,
            module: mod,
            status: 'trialing',
            trialEndsAt: trialEnd,
          },
        });
      }

      const uniqueInvites = [
        ...new Set((dto.invites ?? []).map((e) => e.trim().toLowerCase()).filter((e) => e && e !== user.email.toLowerCase())),
      ];
      for (const email of uniqueInvites) {
        const token = randomBytes(24).toString('hex');
        await tx.invitation.create({
          data: {
            organizationId: createdOrg.id,
            email,
            invitedById: user.id,
            invitedByName: user.name,
            roles: ['Employee'],
            status: 'pending',
            token,
            tokenHash: sha256(token),
            expiresAt: inviteExpiry,
          },
        });
      }

      return createdOrg;
    });

    await this.audit.log({
      organizationId: org.id,
      organizationName: org.name,
      actor: { id: user.id, name: user.name },
      actorRole: 'Organization Owner',
      action: 'workspace.organization.created',
      target: org.name,
    });

    return { organization: serializeOrganizationSummary(org, 1) };
  }
}
