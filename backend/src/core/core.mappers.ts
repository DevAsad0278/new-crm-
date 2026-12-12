import { dateOnly, iso, num, stripNull } from '../common';

export function serializeSessionUser(user: any) {
  const memberships = (user.memberships ?? [])
    .filter((m: any) => m.status === 'active')
    .map((m: any) => ({
      organizationId: m.organization.id,
      slug: m.organization.slug,
      name: m.organization.name,
      industry: m.organization.industry,
      status: m.organization.status,
      roles: (m.roles ?? []).map((r: any) => r.role.name),
    }));

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    title: user.title ?? '',
    avatarInitials: user.avatarInitials ?? '',
    isPlatformAdmin: Boolean(user.isPlatformAdmin),
    emailVerified: Boolean(user.emailVerified),
    memberships,
  };
}

export function serializeOrganizationSummary(org: any, seatCount: number) {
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
    createdAt: dateOnly(org.createdAt),
    lastActivityAt: iso(org.lastActivityAt),
    ownerName: org.owner?.name ?? '',
    ownerEmail: org.owner?.email ?? '',
    seatCount,
    seatLimit: org.seatLimit,
    storageUsedGb: num(org.storageUsedGb),
    storageLimitGb: org.storageLimitGb,
    studentCount: org.studentCount,
    studentLimit: org.studentLimit,
  });
}

export function serializeEntitlement(ent: any) {
  return stripNull({
    module: ent.module,
    status: ent.status,
    expiresAt: dateOnly(ent.expiresAt),
    trialEndsAt: dateOnly(ent.trialEndsAt),
    limits: ent.limits as Record<string, number> | undefined,
  });
}

export function serializeSubscriptionDetail(sub: any) {
  return {
    id: sub.id,
    organizationId: sub.organizationId,
    planId: sub.planId,
    planName: sub.plan?.name ?? 'Professional',
    status: sub.status,
    billingInterval: sub.billingInterval,
    currency: sub.currency,
    monthlyTotal: num(sub.monthlyTotal),
    currentPeriodStart: dateOnly(sub.currentPeriodStart),
    currentPeriodEnd: dateOnly(sub.currentPeriodEnd),
    modules: (sub.entitlements ?? []).map(serializeEntitlement),
    limits: stripNull({
      seats: sub.seatLimit,
      students: sub.studentLimit,
      storageGb: sub.storageLimitGb,
    }),
  };
}

export function serializeMember(m: any) {
  return {
    id: m.id,
    userId: m.userId,
    organizationId: m.organizationId,
    name: m.user?.name ?? '',
    email: m.user?.email ?? '',
    title: m.title || m.user?.title || '',
    department: m.department ?? '',
    departmentId: m.departmentId ?? '',
    roles: (m.roles ?? []).map((r: any) => r.role.name),
    roleIds: (m.roles ?? []).map((r: any) => r.role.id),
    status: m.status,
    joinedAt: dateOnly(m.joinedAt),
    lastActiveAt: iso(m.lastActiveAt),
  };
}

export function serializeRole(r: any) {
  return {
    id: r.id,
    organizationId: r.organizationId,
    name: r.name,
    description: r.description ?? '',
    isSystem: Boolean(r.isSystem),
    permissions: r.permissions ?? [],
    memberCount: r._count?.members ?? 0,
  };
}

export function serializeInvitation(i: any) {
  return stripNull({
    id: i.id,
    organizationId: i.organizationId,
    email: i.email,
    invitedByName: i.invitedByName,
    roles: i.roles ?? [],
    department: i.department,
    status: i.status,
    sentAt: iso(i.sentAt),
    expiresAt: iso(i.expiresAt),
    token: i.token,
  });
}

export function serializeAuditEvent(a: any) {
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
    timestamp: iso(a.timestamp),
    metadata: a.metadata,
  });
}
