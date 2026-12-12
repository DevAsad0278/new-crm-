import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError } from '../common/api-error';
import { AuditService } from '../common/audit.service';
import { TenantContext } from '../common/decorators';
import { dateOnly, iso, num, stripNull } from '../common/format';
import { AuditLogQueryDto, SubscriptionChangeDto } from './billing.dto';
import { computeMonthlyTotal } from './module-catalog';

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  serializeEntitlement(ent: {
    module: string;
    status: string;
    expiresAt: Date | null;
    trialEndsAt: Date | null;
    limits: any;
  }) {
    const now = new Date();
    const isExpired = ent.expiresAt !== null && ent.expiresAt.getTime() < now.getTime();
    const effectiveStatus = isExpired && ent.status !== 'cancelled' ? 'expired' : ent.status;
    return stripNull({
      module: ent.module,
      status: effectiveStatus,
      expiresAt: dateOnly(ent.expiresAt),
      trialEndsAt: dateOnly(ent.trialEndsAt),
      limits: ent.limits ?? undefined,
    });
  }

  serializeSubscription(sub: {
    id: string;
    organizationId: string;
    planId: string;
    status: string;
    billingInterval: string;
    currency: string;
    monthlyTotal: number;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    seatLimit: number;
    studentLimit: number | null;
    storageLimitGb: number;
    plan: { name: string };
    entitlements: Array<{
      module: string;
      status: string;
      expiresAt: Date | null;
      trialEndsAt: Date | null;
      limits: any;
    }>;
  }) {
    return {
      id: sub.id,
      organizationId: sub.organizationId,
      planId: sub.planId,
      planName: sub.plan.name,
      status: sub.status,
      billingInterval: sub.billingInterval as 'monthly' | 'annual',
      currency: sub.currency,
      monthlyTotal: num(sub.monthlyTotal),
      currentPeriodStart: dateOnly(sub.currentPeriodStart)!,
      currentPeriodEnd: dateOnly(sub.currentPeriodEnd)!,
      modules: sub.entitlements.map((e) => this.serializeEntitlement(e)),
      limits: stripNull({
        seats: sub.seatLimit,
        students: sub.studentLimit ?? undefined,
        storageGb: sub.storageLimitGb,
      }),
    };
  }

  serializeInvoice(inv: {
    id: string;
    organizationId: string;
    invoiceNumber: string;
    issuedAt: Date;
    dueAt: Date;
    amount: number;
    currency: string;
    status: string;
    description: string;
  }) {
    return {
      id: inv.id,
      organizationId: inv.organizationId,
      invoiceNumber: inv.invoiceNumber,
      issuedAt: dateOnly(inv.issuedAt)!,
      dueAt: dateOnly(inv.dueAt)!,
      amount: num(inv.amount),
      currency: inv.currency,
      status: inv.status,
      description: inv.description,
    };
  }

  serializeNotification(n: {
    id: string;
    organizationId: string;
    title: string;
    message: string;
    category: string;
    read: boolean;
    createdAt: Date;
    href: string | null;
  }) {
    return stripNull({
      id: n.id,
      organizationId: n.organizationId,
      title: n.title,
      message: n.message,
      category: n.category,
      read: n.read,
      createdAt: iso(n.createdAt)!,
      href: n.href,
    });
  }

  serializeAuditEvent(a: {
    id: string;
    organizationId: string | null;
    organizationName: string | null;
    actorId: string;
    actorName: string;
    actorRole: string;
    action: string;
    target: string;
    outcome: string;
    correlationId: string;
    timestamp: Date;
    metadata: any;
  }) {
    return stripNull({
      id: a.id,
      organizationId: a.organizationId,
      organizationName: a.organizationName,
      actorId: a.actorId,
      actorName: a.actorName,
      actorRole: a.actorRole,
      action: a.action,
      target: a.target,
      outcome: a.outcome,
      correlationId: a.correlationId,
      timestamp: iso(a.timestamp)!,
      metadata: a.metadata ?? undefined,
    });
  }

  serializeChangeRequest(r: {
    id: string;
    subscriptionId: string;
    requestedById: string | null;
    requestedByName: string;
    planId: string;
    modules: string[];
    billingInterval: string;
    status: string;
    note: string | null;
    createdAt: Date;
    resolvedAt: Date | null;
  }) {
    return stripNull({
      id: r.id,
      subscriptionId: r.subscriptionId,
      requestedById: r.requestedById,
      requestedByName: r.requestedByName,
      planId: r.planId,
      modules: r.modules,
      billingInterval: r.billingInterval,
      status: r.status,
      note: r.note,
      createdAt: iso(r.createdAt)!,
      resolvedAt: iso(r.resolvedAt),
    });
  }

  private async getSubscriptionOrThrow(organizationId: string) {
    const sub = await this.prisma.subscription.findUnique({
      where: { organizationId },
      include: { plan: true, entitlements: true },
    });
    if (!sub) throw ApiError.notFound('Subscription not found for this organization.');
    return sub;
  }

  async getSubscription(tenant: TenantContext) {
    const sub = await this.getSubscriptionOrThrow(tenant.org.id);
    const pendingRequest = await this.prisma.subscriptionChangeRequest.findFirst({
      where: { subscriptionId: sub.id, status: 'pending' },
      orderBy: { createdAt: 'desc' },
    });
    return stripNull({
      subscription: this.serializeSubscription(sub),
      pendingRequest: pendingRequest ? this.serializeChangeRequest(pendingRequest) : undefined,
    });
  }

  async previewSubscriptionChange(tenant: TenantContext, dto: SubscriptionChangeDto) {
    const sub = await this.getSubscriptionOrThrow(tenant.org.id);
    const proposedPlan = await this.prisma.plan.findUnique({ where: { id: dto.planId } });
    if (!proposedPlan) {
      throw ApiError.validation('Selected plan does not exist.', { planId: 'Unknown plan ID.' });
    }

    const nextInvoiceTotal = computeMonthlyTotal(dto.modules, dto.billingInterval);
    const proratedChargeNow = Math.max(0, Math.round((nextInvoiceTotal - num(sub.monthlyTotal)) * 0.55));

    const limitChanges: string[] = [
      `Seat limit: ${proposedPlan.seatLimit} seats`,
      `Storage limit: ${proposedPlan.storageLimitGb} GB`,
      'Change request will be reviewed and applied manually by a platform administrator',
    ];

    return {
      preview: {
        currentPlanName: sub.plan.name,
        proposedPlanName: proposedPlan.name,
        currentModules: sub.entitlements.map((e) => e.module),
        proposedModules: dto.modules,
        billingInterval: dto.billingInterval,
        currency: sub.currency,
        proratedChargeNow,
        nextInvoiceTotal,
        effectiveDate: dateOnly(new Date())!,
        limitChanges,
      },
    };
  }

  async requestSubscriptionChange(tenant: TenantContext, dto: SubscriptionChangeDto) {
    const sub = await this.getSubscriptionOrThrow(tenant.org.id);
    const proposedPlan = await this.prisma.plan.findUnique({ where: { id: dto.planId } });
    if (!proposedPlan) {
      throw ApiError.validation('Selected plan does not exist.', { planId: 'Unknown plan ID.' });
    }

    const request = await this.prisma.subscriptionChangeRequest.create({
      data: {
        subscriptionId: sub.id,
        requestedById: tenant.user.id,
        requestedByName: tenant.user.name,
        planId: proposedPlan.id,
        modules: dto.modules,
        billingInterval: dto.billingInterval,
        status: 'pending',
        note: dto.note ?? null,
      },
    });

    await this.prisma.notification.create({
      data: {
        organizationId: tenant.org.id,
        title: 'Subscription change request submitted',
        message: `${tenant.user.name} requested ${proposedPlan.name} (${dto.billingInterval}) with ${dto.modules.length} module(s). A platform administrator will review it.`,
        category: 'billing',
        href: '/subscription',
      },
    });

    await this.auditService.logTenant(
      tenant,
      'subscription.change_requested',
      `${proposedPlan.name} (${dto.modules.join(', ')})`,
      {
        requestId: request.id,
        planId: proposedPlan.id,
        billingInterval: dto.billingInterval,
      },
    );

    return {
      subscription: this.serializeSubscription(sub),
      request: this.serializeChangeRequest(request),
      message: 'Change request submitted. A platform administrator will review and apply it.',
    };
  }

  async listInvoices(tenant: TenantContext) {
    const items = await this.prisma.billingInvoice.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { issuedAt: 'desc' },
    });
    return { items: items.map((i) => this.serializeInvoice(i)) };
  }

  async listNotifications(tenant: TenantContext) {
    const items = await this.prisma.notification.findMany({
      where: {
        organizationId: tenant.org.id,
        OR: [{ userId: null }, { userId: tenant.user.id }],
      },
      orderBy: { createdAt: 'desc' },
    });
    return { items: items.map((n) => this.serializeNotification(n)) };
  }

  async markAllNotificationsRead(tenant: TenantContext) {
    await this.prisma.notification.updateMany({
      where: {
        organizationId: tenant.org.id,
        OR: [{ userId: null }, { userId: tenant.user.id }],
        read: false,
      },
      data: { read: true },
    });
    return { ok: true };
  }

  async markNotificationRead(tenant: TenantContext, id: string) {
    const existing = await this.prisma.notification.findFirst({
      where: {
        id,
        organizationId: tenant.org.id,
        OR: [{ userId: null }, { userId: tenant.user.id }],
      },
    });
    if (!existing) throw ApiError.notFound('Notification not found.');

    const updated = await this.prisma.notification.update({
      where: { id: existing.id },
      data: { read: true },
    });
    return { notification: this.serializeNotification(updated) };
  }

  async listAuditLogs(tenant: TenantContext, query: AuditLogQueryDto) {
    const items = await this.prisma.auditEvent.findMany({
      where: {
        organizationId: tenant.org.id,
        ...(query.action ? { action: query.action } : {}),
      },
      orderBy: { timestamp: 'desc' },
      take: query.limit ?? 100,
    });
    return { items: items.map((a) => this.serializeAuditEvent(a)) };
  }
}
