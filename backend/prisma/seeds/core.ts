import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { d, loadSeed } from '../seed-util';

export const DEMO_PASSWORD = 'Password123!';

export default async function seedCore(prisma: PrismaClient) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = loadSeed<any[]>('users');
  const orgs = loadSeed<any[]>('organizations');
  const roles = loadSeed<any[]>('roles');
  const members = loadSeed<any[]>('members');
  const memberships = loadSeed<Record<string, any>>('memberships');
  const subs = loadSeed<Record<string, any>>('subscriptions');
  const plans = loadSeed<any[]>('plans');

  // Plans
  for (const p of plans) {
    const data = {
      name: p.name, description: p.description, monthlyBasePrice: p.monthlyBasePrice, annualBasePrice: p.annualBasePrice,
      currency: p.currency, includedModules: p.includedModules, seatLimit: p.seatLimit, storageLimitGb: p.storageLimitGb, visible: p.visible,
    };
    await prisma.plan.upsert({ where: { id: p.id }, update: data, create: { id: p.id, ...data } });
  }

  // Users
  for (const u of users) {
    const data = { name: u.name, email: u.email.toLowerCase(), title: u.title, avatarInitials: u.avatarInitials, isPlatformAdmin: u.isPlatformAdmin, emailVerified: u.emailVerified };
    await prisma.user.upsert({ where: { id: u.id }, update: data, create: { id: u.id, passwordHash, ...data } });
  }

  // Organizations
  const userByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));
  for (const o of orgs) {
    const data = {
      slug: o.slug, name: o.name, legalName: o.legalName, industry: o.industry, orgType: o.orgType, country: o.country, timezone: o.timezone,
      locale: o.locale, currency: o.currency, dateFormat: o.dateFormat, status: o.status, logoText: o.logoText, seatLimit: o.seatLimit,
      storageUsedGb: o.storageUsedGb, storageLimitGb: o.storageLimitGb, studentCount: o.studentCount, studentLimit: o.studentLimit,
      ownerId: userByEmail.get(String(o.ownerEmail).toLowerCase()), createdAt: d(o.createdAt), lastActivityAt: d(o.lastActivityAt),
    };
    await prisma.organization.upsert({ where: { id: o.id }, update: data, create: { id: o.id, ...data } });
  }

  // Roles from fixtures
  for (const r of roles) {
    const data = { organizationId: r.organizationId, name: r.name, description: r.description, isSystem: r.isSystem, permissions: r.permissions };
    await prisma.role.upsert({ where: { id: r.id }, update: data, create: { id: r.id, ...data } });
  }

  // Memberships (+ synthesize missing roles from the fixture's per-user permission lists)
  const memberFx = new Map(members.map((m) => [`${m.userId}:${m.organizationId}`, m]));
  for (const [key, ms] of Object.entries(memberships)) {
    const orgId: string = ms.organizationId;
    const userId: string = ms.userId;
    const fx = memberFx.get(key);
    const userFx = users.find((u) => u.id === userId);
    const mrow = userFx?.memberships.find((m: any) => m.organizationId === orgId);
    if (mrow?.status === 'suspended') { /* org-level status only */ }
    const membership = await prisma.membership.upsert({
      where: { userId_organizationId: { userId, organizationId: orgId } },
      update: {},
      create: {
        id: fx?.id, userId, organizationId: orgId, title: fx?.title ?? userFx?.title ?? '', department: fx?.department ?? '',
        departmentId: fx?.departmentId ?? '', status: fx?.status ?? 'active', lmsRole: ms.lmsRole, tasksRole: ms.tasksRole,
        receptionRole: ms.receptionRole, hrRole: ms.hrRole, joinedAt: d(fx?.joinedAt), lastActiveAt: d(fx?.lastActiveAt),
      },
    });
    let permsAssigned = false;
    for (const roleName of ms.roles as string[]) {
      let role = await prisma.role.findUnique({ where: { organizationId_name: { organizationId: orgId, name: roleName } } });
      if (!role) {
        role = await prisma.role.create({
          data: {
            organizationId: orgId, name: roleName, isSystem: ['Organization Owner', 'Organization Admin', 'Support Observer'].includes(roleName),
            description: `${roleName} role`, permissions: permsAssigned ? [] : ms.permissions,
          },
        });
      }
      permsAssigned = true;
      await prisma.membershipRole.upsert({
        where: { membershipId_roleId: { membershipId: membership.id, roleId: role.id } }, update: {}, create: { membershipId: membership.id, roleId: role.id },
      });
    }
  }

  // Subscriptions + entitlements
  for (const s of Object.values(subs)) {
    const data = {
      organizationId: s.organizationId, planId: s.planId, status: s.status, billingInterval: s.billingInterval, currency: s.currency,
      monthlyTotal: s.monthlyTotal, currentPeriodStart: d(s.currentPeriodStart)!, currentPeriodEnd: d(s.currentPeriodEnd)!,
      seatLimit: s.limits.seats, studentLimit: s.limits.students, storageLimitGb: s.limits.storageGb,
    };
    const sub = await prisma.subscription.upsert({ where: { id: s.id }, update: data, create: { id: s.id, ...data } });
    for (const m of s.modules) {
      const e = { status: m.status, expiresAt: d(m.expiresAt), trialEndsAt: d(m.trialEndsAt), limits: m.limits ?? undefined };
      await prisma.moduleEntitlement.upsert({
        where: { subscriptionId_module: { subscriptionId: sub.id, module: m.module } }, update: e, create: { subscriptionId: sub.id, module: m.module, ...e },
      });
    }
  }

  // Invitations
  for (const i of loadSeed<any[]>('invitations')) {
    const data = {
      organizationId: i.organizationId, email: i.email, invitedByName: i.invitedByName, roles: i.roles, department: i.department, status: i.status,
      token: i.token, tokenHash: createHash('sha256').update(i.token).digest('hex'), sentAt: d(i.sentAt)!, expiresAt: d(i.expiresAt)!,
    };
    await prisma.invitation.upsert({ where: { id: i.id }, update: data, create: { id: i.id, ...data } });
  }

  for (const v of loadSeed<any[]>('invoices')) {
    const data = {
      organizationId: v.organizationId, invoiceNumber: v.invoiceNumber, issuedAt: d(v.issuedAt)!, dueAt: d(v.dueAt)!, amount: v.amount,
      currency: v.currency, status: v.status, description: v.description,
    };
    await prisma.billingInvoice.upsert({ where: { id: v.id }, update: data, create: { id: v.id, ...data } });
  }

  for (const n of loadSeed<any[]>('notifications')) {
    const data = { organizationId: n.organizationId, title: n.title, message: n.message, category: n.category, read: n.read, href: n.href, createdAt: d(n.createdAt)! };
    await prisma.notification.upsert({ where: { id: n.id }, update: data, create: { id: n.id, ...data } });
  }

  for (const a of loadSeed<any[]>('auditEvents')) {
    const data = {
      organizationId: a.organizationId, organizationName: a.organizationName, actorId: a.actorId, actorName: a.actorName, actorRole: a.actorRole,
      action: a.action, target: a.target, outcome: a.outcome, correlationId: a.correlationId, timestamp: d(a.timestamp)!, metadata: a.metadata ?? undefined,
    };
    await prisma.auditEvent.upsert({ where: { id: a.id }, update: data, create: { id: a.id, ...data } });
  }
}
