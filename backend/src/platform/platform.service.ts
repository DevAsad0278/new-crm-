import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError } from '../common/api-error';
import { AuditService } from '../common/audit.service';
import { AuthUser } from '../common/decorators';
import { dateOnly, iso, num, parseDate, stripNull } from '../common/format';
import { BillingService } from '../billing/billing.service';
import { computeMonthlyTotal, MODULE_CATALOG } from '../billing/module-catalog';
import {
  CreateInvoiceDto,
  CreatePlanDto,
  PlatformAuditQueryDto,
  RejectChangeRequestDto,
  UpdateInvoiceStatusDto,
  UpdateOrgStatusDto,
  UpdatePlanDto,
  UpsertOrgSubscriptionDto,
} from './platform.dto';

@Injectable()
export class PlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly billingService: BillingService,
  ) {}

  private serializeOrgSummary(org: {
    id: string;
    slug: string;
    name: string;
    legalName: string | null;
    industry: string;
    orgType: string;
    country: string;
    timezone: string;
    locale: string;
    currency: string;
    dateFormat: string;
    status: string;
    logoText: string | null;
    createdAt: Date;
    lastActivityAt: Date;
    seatLimit: number;
    storageUsedGb: number;
    storageLimitGb: number;
    studentCount: number | null;
    studentLimit: number | null;
    owner: { name: string; email: string } | null;
    _count?: { memberships: number };
  }) {
    return stripNull({
      id: org.id,
      slug: org.slug,
      name: org.name,
      legalName: org.legalName,
      industry: org.industry,
      orgType: org.orgType,
      country: org.country,
      timezone: org.timezone,
      locale: org.locale,
      currency: org.currency,
      dateFormat: org.dateFormat,
      status: org.status,
      logoText: org.logoText,
      createdAt: dateOnly(org.createdAt)!,
      lastActivityAt: iso(org.lastActivityAt)!,
      ownerName: org.owner?.name ?? '',
      ownerEmail: org.owner?.email ?? '',
      seatCount: org._count?.memberships ?? 0,
      seatLimit: org.seatLimit,
      storageUsedGb: num(org.storageUsedGb),
      storageLimitGb: org.storageLimitGb,
      studentCount: org.studentCount,
      studentLimit: org.studentLimit,
    });
  }

  private async resolveOrgOrThrow(idOrSlug: string) {
    const org = await this.prisma.organization.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      include: {
        owner: { select: { name: true, email: true } },
        _count: { select: { memberships: { where: { status: 'active' } } } },
      },
    });
    if (!org) throw ApiError.notFound('Organization not found.');
    return org;
  }

  async getOverview() {
    const [orgs, subs, activeUsersList, failedInvoices] = await Promise.all([
      this.prisma.organization.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          owner: { select: { name: true, email: true } },
          _count: { select: { memberships: { where: { status: 'active' } } } },
        },
      }),
      this.prisma.subscription.findMany({
        include: { entitlements: true },
      }),
      this.prisma.membership.findMany({
        where: { status: 'active' },
        distinct: ['userId'],
        select: { userId: true },
      }),
      this.prisma.billingInvoice.findMany({
        where: { status: 'failed' },
        orderBy: { issuedAt: 'desc' },
      }),
    ]);

    const mrr = subs.reduce((acc, s) => acc + (s.status === 'active' ? num(s.monthlyTotal) : 0), 0);
    const now = new Date();

    const moduleAdoption = MODULE_CATALOG.map((m) => ({
      module: m.shortName,
      count: subs.filter((s) =>
        s.entitlements.some(
          (ent) =>
            ent.module === m.key &&
            ent.status !== 'cancelled' &&
            ent.status !== 'expired' &&
            !(ent.expiresAt && ent.expiresAt < now),
        ),
      ).length,
    }));

    return {
      kpis: {
        totalOrganizations: orgs.length,
        activeSubscriptions: subs.filter((s) => s.status === 'active').length,
        trialingSubscriptions: subs.filter((s) => s.status === 'trialing').length,
        suspendedOrganizations: orgs.filter((o) => o.status === 'suspended').length,
        mrr,
        arr: mrr * 12,
        activeUsers: activeUsersList.length,
        failedPayments: failedInvoices.length,
      },
      moduleAdoption,
      recentSignups: orgs.slice(0, 4).map((o) => this.serializeOrgSummary(o)),
      failedInvoices: failedInvoices.map((i) => this.billingService.serializeInvoice(i)),
    };
  }

  async listOrganizations() {
    const orgs = await this.prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        owner: { select: { name: true, email: true } },
        _count: { select: { memberships: { where: { status: 'active' } } } },
        subscription: { include: { entitlements: true } },
      },
    });

    const items = orgs.map((org) => ({
      ...this.serializeOrgSummary(org),
      subscriptionStatus: org.subscription?.status ?? 'active',
      activeModules: org.subscription?.entitlements.map((e) => e.module) ?? [],
    }));
    return { items };
  }

  async getOrganizationDetail(idOrSlug: string) {
    const org = await this.resolveOrgOrThrow(idOrSlug);

    const [sub, invoices, memberships, auditEvents] = await Promise.all([
      this.prisma.subscription.findUnique({
        where: { organizationId: org.id },
        include: {
          plan: true,
          entitlements: true,
          changeRequests: { orderBy: { createdAt: 'desc' } },
        },
      }),
      this.prisma.billingInvoice.findMany({
        where: { organizationId: org.id },
        orderBy: { issuedAt: 'desc' },
      }),
      this.prisma.membership.findMany({
        where: { organizationId: org.id },
        include: {
          user: { select: { id: true, name: true, email: true } },
          roles: { include: { role: { select: { id: true, name: true } } } },
        },
        orderBy: { joinedAt: 'asc' },
      }),
      this.prisma.auditEvent.findMany({
        where: { organizationId: org.id },
        orderBy: { timestamp: 'desc' },
        take: 100,
      }),
    ]);

    const members = memberships.map((m) => ({
      id: m.id,
      userId: m.userId,
      organizationId: m.organizationId,
      name: m.user.name,
      email: m.user.email,
      title: m.title,
      department: m.department,
      departmentId: m.departmentId,
      roles: m.roles.map((r) => r.role.name),
      roleIds: m.roles.map((r) => r.role.id),
      status: m.status,
      joinedAt: dateOnly(m.joinedAt)!,
      lastActiveAt: iso(m.lastActiveAt)!,
    }));

    return stripNull({
      organization: this.serializeOrgSummary(org),
      subscription: sub ? this.billingService.serializeSubscription(sub) : undefined,
      invoices: invoices.map((i) => this.billingService.serializeInvoice(i)),
      members,
      auditEvents: auditEvents.map((a) => this.billingService.serializeAuditEvent(a)),
      changeRequests: (sub?.changeRequests ?? []).map((r) => this.billingService.serializeChangeRequest(r)),
    });
  }

  async updateOrganizationStatus(idOrSlug: string, actor: AuthUser, dto: UpdateOrgStatusDto) {
    const existing = await this.resolveOrgOrThrow(idOrSlug);
    const updated = await this.prisma.organization.update({
      where: { id: existing.id },
      data: { status: dto.status },
      include: {
        owner: { select: { name: true, email: true } },
        _count: { select: { memberships: { where: { status: 'active' } } } },
      },
    });

    await this.auditService.log({
      organizationId: updated.id,
      organizationName: updated.name,
      actor,
      actorRole: 'Platform Super Admin',
      action: `platform.organization.${dto.status}`,
      target: `${updated.name} (${updated.id})`,
      metadata: dto.reason ? { reason: dto.reason } : undefined,
    });

    return { organization: this.serializeOrgSummary(updated) };
  }

  async listSubscriptions() {
    const subs = await this.prisma.subscription.findMany({
      include: {
        plan: true,
        entitlements: true,
        organization: { select: { name: true } },
      },
      orderBy: { currentPeriodEnd: 'asc' },
    });

    return {
      items: subs.map((s) => ({
        ...this.billingService.serializeSubscription(s),
        organizationName: s.organization.name,
      })),
    };
  }

  async listPlans() {
    const plans = await this.prisma.plan.findMany({
      include: { _count: { select: { subscriptions: true } } },
      orderBy: { monthlyBasePrice: 'asc' },
    });

    return {
      items: plans.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        monthlyBasePrice: num(p.monthlyBasePrice),
        annualBasePrice: num(p.annualBasePrice),
        currency: p.currency,
        includedModules: p.includedModules,
        seatLimit: p.seatLimit,
        storageLimitGb: p.storageLimitGb,
        visible: p.visible,
        activeOrganizationsCount: p._count.subscriptions,
      })),
    };
  }

  async updatePlan(actor: AuthUser, dto: UpdatePlanDto) {
    const existing = await this.prisma.plan.findUnique({ where: { id: dto.id } });
    if (!existing) throw ApiError.notFound('Plan not found.');

    const { id, ...rest } = dto;
    const updated = await this.prisma.plan.update({
      where: { id },
      data: rest,
      include: { _count: { select: { subscriptions: true } } },
    });

    await this.auditService.log({
      actor,
      actorRole: 'Platform Super Admin',
      action: 'platform.plan.updated',
      target: updated.name,
    });

    return {
      plan: {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        monthlyBasePrice: num(updated.monthlyBasePrice),
        annualBasePrice: num(updated.annualBasePrice),
        currency: updated.currency,
        includedModules: updated.includedModules,
        seatLimit: updated.seatLimit,
        storageLimitGb: updated.storageLimitGb,
        visible: updated.visible,
        activeOrganizationsCount: updated._count.subscriptions,
      },
    };
  }

  async createPlan(actor: AuthUser, dto: CreatePlanDto) {
    const created = await this.prisma.plan.create({
      data: {
        ...(dto.id ? { id: dto.id } : {}),
        name: dto.name,
        description: dto.description ?? '',
        monthlyBasePrice: dto.monthlyBasePrice,
        annualBasePrice: dto.annualBasePrice,
        currency: dto.currency ?? 'USD',
        includedModules: dto.includedModules,
        seatLimit: dto.seatLimit,
        storageLimitGb: dto.storageLimitGb,
        visible: dto.visible ?? true,
      },
      include: { _count: { select: { subscriptions: true } } },
    });

    await this.auditService.log({
      actor,
      actorRole: 'Platform Super Admin',
      action: 'platform.plan.created',
      target: created.name,
    });

    return {
      plan: {
        id: created.id,
        name: created.name,
        description: created.description,
        monthlyBasePrice: num(created.monthlyBasePrice),
        annualBasePrice: num(created.annualBasePrice),
        currency: created.currency,
        includedModules: created.includedModules,
        seatLimit: created.seatLimit,
        storageLimitGb: created.storageLimitGb,
        visible: created.visible,
        activeOrganizationsCount: created._count.subscriptions,
      },
    };
  }

  async listUsers() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        title: true,
        avatarInitials: true,
        isPlatformAdmin: true,
        emailVerified: true,
        isActive: true,
        memberships: {
          select: {
            organization: {
              select: { id: true, slug: true, name: true, industry: true, status: true },
            },
            roles: { select: { role: { select: { name: true } } } },
          },
        },
      },
    });

    return {
      items: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        title: u.title,
        avatarInitials: u.avatarInitials,
        isPlatformAdmin: u.isPlatformAdmin,
        emailVerified: u.emailVerified,
        isActive: u.isActive,
        memberships: u.memberships.map((m) => ({
          organizationId: m.organization.id,
          slug: m.organization.slug,
          name: m.organization.name,
          industry: m.organization.industry,
          status: m.organization.status,
          roles: m.roles.map((r) => r.role.name),
        })),
      })),
    };
  }

  async listAuditLogs(query: PlatformAuditQueryDto) {
    const items = await this.prisma.auditEvent.findMany({
      where: query.action ? { action: query.action } : undefined,
      orderBy: { timestamp: 'desc' },
      take: query.limit ?? 100,
    });
    return { items: items.map((a) => this.billingService.serializeAuditEvent(a)) };
  }

  async upsertOrganizationSubscription(idOrSlug: string, actor: AuthUser, dto: UpsertOrgSubscriptionDto) {
    const org = await this.resolveOrgOrThrow(idOrSlug);
    const plan = await this.prisma.plan.findUnique({ where: { id: dto.planId } });
    if (!plan) throw ApiError.validation('Selected plan does not exist.', { planId: 'Unknown plan ID.' });

    const periodEnd = parseDate(dto.currentPeriodEnd);
    if (!periodEnd) throw ApiError.validation('Invalid currentPeriodEnd date.', { currentPeriodEnd: 'Invalid date.' });

    const activeModules = dto.modules
      .filter((m) => m.status === 'active' || m.status === 'trialing' || m.status === 'past_due')
      .map((m) => m.module);
    const computedTotal = dto.monthlyTotal ?? computeMonthlyTotal(activeModules, dto.billingInterval);

    const updatedSub = await this.prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.upsert({
        where: { organizationId: org.id },
        update: {
          planId: plan.id,
          status: dto.status,
          billingInterval: dto.billingInterval,
          monthlyTotal: computedTotal,
          currentPeriodEnd: periodEnd,
          seatLimit: dto.seatLimit,
          storageLimitGb: dto.storageLimitGb,
          studentLimit: dto.studentLimit ?? null,
          notes: dto.notes ?? null,
        },
        create: {
          organizationId: org.id,
          planId: plan.id,
          status: dto.status,
          billingInterval: dto.billingInterval,
          currency: org.currency,
          monthlyTotal: computedTotal,
          currentPeriodStart: new Date(),
          currentPeriodEnd: periodEnd,
          seatLimit: dto.seatLimit,
          storageLimitGb: dto.storageLimitGb,
          studentLimit: dto.studentLimit ?? null,
          notes: dto.notes ?? null,
        },
      });

      const moduleNames = dto.modules.map((m) => m.module);
      await tx.moduleEntitlement.deleteMany({
        where: { subscriptionId: sub.id, module: { notIn: moduleNames } },
      });

      for (const mod of dto.modules) {
        const expiresAt = mod.expiresAt ? parseDate(mod.expiresAt) ?? null : null;
        const trialEndsAt = mod.trialEndsAt ? parseDate(mod.trialEndsAt) ?? null : null;
        await tx.moduleEntitlement.upsert({
          where: { subscriptionId_module: { subscriptionId: sub.id, module: mod.module } },
          update: {
            status: mod.status,
            expiresAt,
            trialEndsAt,
            limits: mod.limits ?? undefined,
          },
          create: {
            subscriptionId: sub.id,
            module: mod.module,
            status: mod.status,
            expiresAt,
            trialEndsAt,
            limits: mod.limits ?? undefined,
          },
        });
      }

      await tx.organization.update({
        where: { id: org.id },
        data: {
          seatLimit: dto.seatLimit,
          storageLimitGb: dto.storageLimitGb,
          ...(dto.studentLimit !== undefined ? { studentLimit: dto.studentLimit } : {}),
        },
      });

      return tx.subscription.findUniqueOrThrow({
        where: { id: sub.id },
        include: { plan: true, entitlements: true },
      });
    });

    await this.auditService.log({
      organizationId: org.id,
      organizationName: org.name,
      actor,
      actorRole: 'Platform Super Admin',
      action: 'platform.subscription.updated',
      target: `${org.name}: ${plan.name} (${dto.modules.length} modules)`,
      metadata: { planId: plan.id, status: dto.status, monthlyTotal: computedTotal },
    });

    return { subscription: this.billingService.serializeSubscription(updatedSub) };
  }

  async listChangeRequests() {
    const [requests, plans] = await Promise.all([
      this.prisma.subscriptionChangeRequest.findMany({
        include: {
          subscription: {
            include: { organization: { select: { id: true, name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.plan.findMany({ select: { id: true, name: true } }),
    ]);

    const planNames = new Map(plans.map((p) => [p.id, p.name]));
    const sorted = [...requests].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    return {
      items: sorted.map((r) => ({
        ...this.billingService.serializeChangeRequest(r),
        organizationId: r.subscription.organization.id,
        organizationName: r.subscription.organization.name,
        planName: planNames.get(r.planId) ?? r.planId,
      })),
    };
  }

  async applyChangeRequest(id: string, actor: AuthUser) {
    const req = await this.prisma.subscriptionChangeRequest.findUnique({
      where: { id },
      include: { subscription: { include: { organization: true } } },
    });
    if (!req) throw ApiError.notFound('Subscription change request not found.');
    if (req.status !== 'pending') {
      throw ApiError.validation(`Change request is already ${req.status}.`);
    }

    const plan = await this.prisma.plan.findUnique({ where: { id: req.planId } });
    if (!plan) throw ApiError.notFound('Target plan not found.');

    const interval = req.billingInterval === 'annual' ? 'annual' : 'monthly';
    const monthlyTotal = computeMonthlyTotal(req.modules, interval);
    const org = req.subscription.organization;

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: req.subscriptionId },
        data: {
          planId: plan.id,
          billingInterval: interval,
          monthlyTotal,
          seatLimit: plan.seatLimit,
          storageLimitGb: plan.storageLimitGb,
          status: 'active',
        },
      });

      await tx.moduleEntitlement.deleteMany({
        where: { subscriptionId: req.subscriptionId, module: { notIn: req.modules } },
      });

      for (const mod of req.modules) {
        await tx.moduleEntitlement.upsert({
          where: { subscriptionId_module: { subscriptionId: req.subscriptionId, module: mod } },
          update: { status: 'active' },
          create: { subscriptionId: req.subscriptionId, module: mod, status: 'active' },
        });
      }

      await tx.organization.update({
        where: { id: org.id },
        data: { seatLimit: plan.seatLimit, storageLimitGb: plan.storageLimitGb },
      });

      const resolved = await tx.subscriptionChangeRequest.update({
        where: { id: req.id },
        data: { status: 'applied', resolvedAt: new Date() },
      });

      const sub = await tx.subscription.findUniqueOrThrow({
        where: { id: req.subscriptionId },
        include: { plan: true, entitlements: true },
      });

      return { resolved, sub };
    });

    await this.prisma.notification.create({
      data: {
        organizationId: org.id,
        title: 'Subscription change applied',
        message: `Your subscription has been updated to ${plan.name} (${interval}) with ${req.modules.length} module(s).`,
        category: 'billing',
        href: '/subscription',
      },
    });

    await this.auditService.log({
      organizationId: org.id,
      organizationName: org.name,
      actor,
      actorRole: 'Platform Super Admin',
      action: 'platform.change_request.applied',
      target: `${org.name}: ${plan.name} (${req.modules.join(', ')})`,
      metadata: { requestId: req.id },
    });

    return {
      request: this.billingService.serializeChangeRequest(result.resolved),
      subscription: this.billingService.serializeSubscription(result.sub),
    };
  }

  async rejectChangeRequest(id: string, actor: AuthUser, dto: RejectChangeRequestDto) {
    const req = await this.prisma.subscriptionChangeRequest.findUnique({
      where: { id },
      include: { subscription: { include: { organization: true } } },
    });
    if (!req) throw ApiError.notFound('Subscription change request not found.');
    if (req.status !== 'pending') {
      throw ApiError.validation(`Change request is already ${req.status}.`);
    }

    const updated = await this.prisma.subscriptionChangeRequest.update({
      where: { id: req.id },
      data: {
        status: 'rejected',
        resolvedAt: new Date(),
        ...(dto.note !== undefined ? { note: dto.note } : {}),
      },
    });

    const org = req.subscription.organization;
    await this.prisma.notification.create({
      data: {
        organizationId: org.id,
        title: 'Subscription change request rejected',
        message: dto.note
          ? `Your subscription change request was rejected: ${dto.note}`
          : 'Your subscription change request was rejected by a platform administrator.',
        category: 'billing',
        href: '/subscription',
      },
    });

    await this.auditService.log({
      organizationId: org.id,
      organizationName: org.name,
      actor,
      actorRole: 'Platform Super Admin',
      action: 'platform.change_request.rejected',
      target: `${org.name} (${req.id})`,
      metadata: dto.note ? { note: dto.note } : undefined,
    });

    return { request: this.billingService.serializeChangeRequest(updated) };
  }

  async createInvoice(idOrSlug: string, actor: AuthUser, dto: CreateInvoiceDto) {
    const org = await this.resolveOrgOrThrow(idOrSlug);
    const year = new Date().getFullYear();
    const prefix = `SUB-${year}-`;
    const latest = await this.prisma.billingInvoice.findFirst({
      where: { invoiceNumber: { startsWith: prefix } },
      orderBy: { invoiceNumber: 'desc' },
      select: { invoiceNumber: true },
    });
    let nextSeq = 1;
    if (latest) {
      const suffix = parseInt(latest.invoiceNumber.slice(prefix.length), 10);
      if (!Number.isNaN(suffix)) nextSeq = suffix + 1;
    }
    const invoiceNumber = `${prefix}${String(nextSeq).padStart(4, '0')}`;

    const issuedAt = new Date();
    const dueAt = dto.dueAt ? parseDate(dto.dueAt) : new Date(issuedAt.getTime() + 14 * 86_400_000);
    if (!dueAt) throw ApiError.validation('Invalid dueAt date.', { dueAt: 'Invalid date.' });

    const created = await this.prisma.billingInvoice.create({
      data: {
        organizationId: org.id,
        invoiceNumber,
        issuedAt,
        dueAt,
        amount: dto.amount,
        currency: dto.currency ?? org.currency,
        status: dto.status ?? 'open',
        description: dto.description,
      },
    });

    await this.auditService.log({
      organizationId: org.id,
      organizationName: org.name,
      actor,
      actorRole: 'Platform Super Admin',
      action: 'platform.invoice.created',
      target: `${created.invoiceNumber} (${org.name})`,
      metadata: { amount: dto.amount, status: created.status },
    });

    return { invoice: this.billingService.serializeInvoice(created) };
  }

  async updateInvoiceStatus(invoiceId: string, actor: AuthUser, dto: UpdateInvoiceStatusDto) {
    const existing = await this.prisma.billingInvoice.findUnique({
      where: { id: invoiceId },
      include: { organization: { select: { name: true } } },
    });
    if (!existing) throw ApiError.notFound('Invoice not found.');

    const updated = await this.prisma.billingInvoice.update({
      where: { id: invoiceId },
      data: { status: dto.status },
    });

    await this.auditService.log({
      organizationId: existing.organizationId,
      organizationName: existing.organization.name,
      actor,
      actorRole: 'Platform Super Admin',
      action: 'platform.invoice.updated',
      target: `${existing.invoiceNumber} -> ${dto.status}`,
      metadata: { invoiceId: existing.id, status: dto.status },
    });

    return { invoice: this.billingService.serializeInvoice(updated) };
  }
}
