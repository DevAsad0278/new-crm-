import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError } from '../common/api-error';
import { AuditService } from '../common/audit.service';
import { TenantContext } from '../common/decorators';
import { iso, parseDate, stripNull } from '../common/format';
import { hasPermission } from '../common/permissions';
import {
  CheckInVisitorDto,
  CreateAppointmentDto,
  PreRegisterVisitorDto,
  UpdateAppointmentDto,
  UpdateReceptionSettingsDto,
  UpdateVisitorDto,
} from './reception.dto';

function maskEmail(email: string): string {
  if (!email) return '';
  const [local, domain] = email.split('@');
  if (!local || !domain) return '••••@••••';
  return `${local.slice(0, 2)}•••@${domain}`;
}

function maskPhone(phone: string): string {
  if (!phone) return '';
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return '••••';
  return `••• ••• ${trimmed.slice(-4)}`;
}

const VALID_VISITOR_TRANSITIONS: Record<string, string[]> = {
  expected: ['awaiting_approval', 'checked_in', 'declined', 'no_show'],
  awaiting_approval: ['checked_in', 'declined', 'no_show'],
  checked_in: ['checked_out'],
  checked_out: [],
  declined: ['expected', 'checked_in'],
  no_show: ['expected', 'checked_in'],
};

const VALID_APPT_TRANSITIONS: Record<string, string[]> = {
  scheduled: ['confirmed', 'rescheduled', 'arrived', 'cancelled', 'no_show'],
  confirmed: ['rescheduled', 'arrived', 'completed', 'cancelled', 'no_show'],
  rescheduled: ['confirmed', 'arrived', 'completed', 'cancelled', 'no_show'],
  arrived: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
  no_show: ['rescheduled', 'confirmed'],
};

@Injectable()
export class ReceptionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private serializeVisitor(v: any, canViewPii: boolean) {
    return stripNull({
      id: v.id,
      organizationId: v.organizationId,
      visitorName: v.visitorName,
      company: v.company,
      email: canViewPii ? v.email : maskEmail(v.email),
      phone: canViewPii ? v.phone : maskPhone(v.phone),
      hostName: v.hostName,
      hostDepartment: v.hostDepartment,
      purpose: v.purpose,
      location: v.location,
      badgeCode: v.badgeCode,
      policyAcknowledged: v.policyAcknowledged,
      status: v.status,
      expectedAt: iso(v.expectedAt),
      checkedInAt: iso(v.checkedInAt),
      checkedOutAt: iso(v.checkedOutAt),
    });
  }

  private serializeAppointment(a: any) {
    return stripNull({
      id: a.id,
      organizationId: a.organizationId,
      visitorName: a.visitorName,
      company: a.company,
      hostName: a.hostName,
      location: a.location,
      purpose: a.purpose,
      scheduledAt: iso(a.scheduledAt),
      timezone: a.timezone,
      status: a.status,
    });
  }

  private async ensureSettings(organizationId: string) {
    return this.prisma.receptionSettings.upsert({
      where: { organizationId },
      update: {},
      create: {
        organizationId,
        requirePolicyAcknowledgement: true,
        hideSensitivePurposeOnLobby: true,
        requireHostApproval: false,
        badgePrefix: 'V',
        nextBadgeNumber: 205,
        retentionDays: 90,
        locations: ['Main Lobby'],
      },
    });
  }

  private async nextBadgeCode(organizationId: string): Promise<string> {
    await this.ensureSettings(organizationId);
    const updated = await this.prisma.receptionSettings.update({
      where: { organizationId },
      data: { nextBadgeNumber: { increment: 1 } },
    });
    const seq = updated.nextBadgeNumber - 1;
    return `${updated.badgePrefix}-${seq}`;
  }

  private async resolveHost(organizationId: string, hostName?: string, hostUserId?: string) {
    if (hostUserId) {
      const m = await this.prisma.membership.findFirst({
        where: { organizationId, userId: hostUserId, status: 'active' },
        include: { user: { select: { id: true, name: true } } },
      });
      if (!m) throw ApiError.validation('Selected host is not an active member of this organization.', { hostUserId: 'Invalid host' });
      return { hostUserId: m.userId, hostName: m.user.name, hostDepartment: m.department || 'Operations' };
    }
    if (hostName) {
      const m = await this.prisma.membership.findFirst({
        where: {
          organizationId,
          status: 'active',
          user: { name: { equals: hostName.trim(), mode: 'insensitive' } },
        },
        include: { user: { select: { id: true, name: true } } },
      });
      if (m) {
        return { hostUserId: m.userId, hostName: m.user.name, hostDepartment: m.department || 'Operations' };
      }
    }
    return { hostUserId: null, hostName: hostName?.trim() || 'Front Desk', hostDepartment: 'Operations' };
  }

  async listVisitors(
    tenant: TenantContext,
    filters: { status?: string; location?: string; host?: string; search?: string },
  ) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'reception.visitor.pii');
    const where: any = { organizationId: tenant.org.id };
    if (filters.status) where.status = filters.status;
    if (filters.location) where.location = filters.location;
    if (filters.host) where.hostName = { contains: filters.host, mode: 'insensitive' };
    if (filters.search) {
      where.OR = [
        { visitorName: { contains: filters.search, mode: 'insensitive' } },
        { company: { contains: filters.search, mode: 'insensitive' } },
        { hostName: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    const rows = await this.prisma.receptionVisitor.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return { items: rows.map((v) => this.serializeVisitor(v, canViewPii)) };
  }

  async getVisitor(tenant: TenantContext, id: string) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'reception.visitor.pii');
    const v = await this.prisma.receptionVisitor.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!v) throw ApiError.notFound('Visitor record not found.');
    return { visitor: this.serializeVisitor(v, canViewPii) };
  }

  async checkInVisitor(tenant: TenantContext, dto: CheckInVisitorDto) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'reception.visitor.pii');
    const settings = await this.ensureSettings(tenant.org.id);
    if (settings.requirePolicyAcknowledgement && !dto.policyAcknowledged) {
      throw ApiError.validation('Visitor must acknowledge site safety and privacy policy.', {
        policyAcknowledged: 'Policy acknowledgement is required.',
      });
    }

    const host = await this.resolveHost(tenant.org.id, dto.hostName, dto.hostUserId);
    const awaitingApproval = settings.requireHostApproval;
    const badgeCode = awaitingApproval ? null : await this.nextBadgeCode(tenant.org.id);

    const visitor = await this.prisma.receptionVisitor.create({
      data: {
        organizationId: tenant.org.id,
        visitorName: dto.visitorName.trim(),
        company: dto.company?.trim() || 'Independent',
        email: dto.email?.trim() || '',
        phone: dto.phone?.trim() || '',
        hostUserId: host.hostUserId,
        hostName: host.hostName,
        hostDepartment: host.hostDepartment,
        purpose: dto.purpose.trim(),
        location: dto.location.trim(),
        badgeCode,
        policyAcknowledged: dto.policyAcknowledged,
        status: awaitingApproval ? 'awaiting_approval' : 'checked_in',
        checkedInAt: awaitingApproval ? null : new Date(),
      },
    });

    if (host.hostUserId) {
      await this.prisma.notification.create({
        data: {
          organizationId: tenant.org.id,
          userId: host.hostUserId,
          title: awaitingApproval ? 'Visitor awaiting your approval' : 'Visitor checked in',
          message: `${visitor.visitorName} (${visitor.company}) arrived at ${visitor.location}.`,
          category: 'reception',
          href: `/reception/visitors/${visitor.id}`,
        },
      });
    }

    await this.audit.logTenant(
      tenant,
      'reception.visitor.checked_in',
      `${visitor.visitorName}${visitor.badgeCode ? ` (${visitor.badgeCode})` : ''}`,
    );

    return { visitor: this.serializeVisitor(visitor, canViewPii) };
  }

  async preRegisterVisitor(tenant: TenantContext, dto: PreRegisterVisitorDto) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'reception.visitor.pii');
    const host = await this.resolveHost(tenant.org.id, dto.hostName, dto.hostUserId);
    const expectedAt = parseDate(dto.expectedAt) ?? new Date();

    const visitor = await this.prisma.receptionVisitor.create({
      data: {
        organizationId: tenant.org.id,
        visitorName: dto.visitorName.trim(),
        company: dto.company?.trim() || 'Independent',
        email: dto.email?.trim() || '',
        phone: dto.phone?.trim() || '',
        hostUserId: host.hostUserId,
        hostName: host.hostName,
        hostDepartment: host.hostDepartment,
        purpose: dto.purpose.trim(),
        location: dto.location.trim(),
        policyAcknowledged: Boolean(dto.policyAcknowledged),
        status: 'expected',
        expectedAt,
      },
    });

    await this.audit.logTenant(tenant, 'reception.visitor.pre_registered', visitor.visitorName);
    return { visitor: this.serializeVisitor(visitor, canViewPii) };
  }

  async updateVisitor(tenant: TenantContext, id: string, dto: UpdateVisitorDto) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'reception.visitor.pii');
    const existing = await this.prisma.receptionVisitor.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Visitor record not found.');

    const data: any = {};
    if (dto.purpose !== undefined) data.purpose = dto.purpose.trim();
    if (dto.location !== undefined) data.location = dto.location.trim();
    if (dto.policyAcknowledged !== undefined) data.policyAcknowledged = dto.policyAcknowledged;

    if (dto.status && dto.status !== existing.status) {
      const allowed = VALID_VISITOR_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(dto.status)) {
        throw ApiError.validation(`Cannot transition visitor from ${existing.status} to ${dto.status}.`, {
          status: 'Invalid status transition.',
        });
      }
      data.status = dto.status;
      if (dto.status === 'checked_in') {
        data.checkedInAt = existing.checkedInAt ?? new Date();
        if (!existing.badgeCode) {
          data.badgeCode = await this.nextBadgeCode(tenant.org.id);
        }
      } else if (dto.status === 'checked_out') {
        data.checkedOutAt = new Date();
      }
    }

    const updated = await this.prisma.receptionVisitor.update({
      where: { id: existing.id },
      data,
    });

    if (dto.status && dto.status !== existing.status) {
      await this.audit.logTenant(tenant, `reception.visitor.${dto.status}`, updated.visitorName);
    }

    return { visitor: this.serializeVisitor(updated, canViewPii) };
  }

  async checkOutVisitor(tenant: TenantContext, id: string) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'reception.visitor.pii');
    const existing = await this.prisma.receptionVisitor.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Visitor not found.');
    if (existing.status !== 'checked_in') {
      throw ApiError.validation('Only checked-in visitors can be checked out.', {
        status: `Visitor is currently ${existing.status}.`,
      });
    }

    const updated = await this.prisma.receptionVisitor.update({
      where: { id: existing.id },
      data: { status: 'checked_out', checkedOutAt: new Date() },
    });

    await this.audit.logTenant(tenant, 'reception.visitor.checked_out', updated.visitorName);
    return { visitor: this.serializeVisitor(updated, canViewPii) };
  }

  async listQueue(tenant: TenantContext) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'reception.visitor.pii');
    const rows = await this.prisma.receptionVisitor.findMany({
      where: {
        organizationId: tenant.org.id,
        status: { in: ['expected', 'awaiting_approval', 'checked_in'] },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
    return { items: rows.map((v) => this.serializeVisitor(v, canViewPii)) };
  }

  async listHosts(tenant: TenantContext) {
    const members = await this.prisma.membership.findMany({
      where: { organizationId: tenant.org.id, status: 'active' },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { joinedAt: 'asc' },
    });
    return {
      items: members.map((m) => ({
        id: m.userId,
        name: m.user.name,
        email: m.user.email,
        department: m.department,
        title: m.title,
        receptionRole: m.receptionRole ?? 'host',
      })),
    };
  }

  async listAppointments(tenant: TenantContext, filters: { status?: string }) {
    const where: any = { organizationId: tenant.org.id };
    if (filters.status) where.status = filters.status;
    const rows = await this.prisma.receptionAppointment.findMany({
      where,
      orderBy: { scheduledAt: 'asc' },
    });
    return { items: rows.map((a) => this.serializeAppointment(a)) };
  }

  async createAppointment(tenant: TenantContext, dto: CreateAppointmentDto) {
    const scheduledAt = parseDate(dto.scheduledAt);
    if (!scheduledAt) {
      throw ApiError.validation('Valid scheduledAt date/time is required.', { scheduledAt: 'Invalid date.' });
    }
    const host = await this.resolveHost(tenant.org.id, dto.hostName || tenant.user.name, dto.hostUserId);
    const appt = await this.prisma.receptionAppointment.create({
      data: {
        organizationId: tenant.org.id,
        visitorName: dto.visitorName.trim(),
        company: dto.company?.trim() || 'Independent',
        hostUserId: host.hostUserId,
        hostName: host.hostName,
        location: dto.location?.trim() || 'Main Lobby',
        purpose: dto.purpose?.trim() || 'Meeting',
        scheduledAt,
        timezone: dto.timezone || tenant.org.timezone,
        status: 'confirmed',
      },
    });
    await this.audit.logTenant(tenant, 'reception.appointment.created', appt.visitorName);
    return { appointment: this.serializeAppointment(appt) };
  }

  async updateAppointment(tenant: TenantContext, id: string, dto: UpdateAppointmentDto) {
    const existing = await this.prisma.receptionAppointment.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Appointment not found.');

    const data: any = {};
    if (dto.location !== undefined) data.location = dto.location.trim();
    if (dto.purpose !== undefined) data.purpose = dto.purpose.trim();
    if (dto.hostName !== undefined) {
      const host = await this.resolveHost(tenant.org.id, dto.hostName);
      data.hostName = host.hostName;
      data.hostUserId = host.hostUserId;
    }
    if (dto.scheduledAt !== undefined) {
      const parsed = parseDate(dto.scheduledAt);
      if (!parsed) throw ApiError.validation('Invalid scheduledAt date.', { scheduledAt: 'Invalid date.' });
      data.scheduledAt = parsed;
    }
    if (dto.status && dto.status !== existing.status) {
      const allowed = VALID_APPT_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(dto.status)) {
        throw ApiError.validation(`Cannot transition appointment from ${existing.status} to ${dto.status}.`, {
          status: 'Invalid status transition.',
        });
      }
      data.status = dto.status;
    }

    const updated = await this.prisma.receptionAppointment.update({
      where: { id: existing.id },
      data,
    });
    await this.audit.logTenant(tenant, 'reception.appointment.updated', updated.visitorName);
    return { appointment: this.serializeAppointment(updated) };
  }

  async getSettings(tenant: TenantContext) {
    const settings = await this.ensureSettings(tenant.org.id);
    return { settings };
  }

  async updateSettings(tenant: TenantContext, dto: UpdateReceptionSettingsDto) {
    await this.ensureSettings(tenant.org.id);
    const settings = await this.prisma.receptionSettings.update({
      where: { organizationId: tenant.org.id },
      data: {
        ...(dto.requirePolicyAcknowledgement !== undefined && { requirePolicyAcknowledgement: dto.requirePolicyAcknowledgement }),
        ...(dto.hideSensitivePurposeOnLobby !== undefined && { hideSensitivePurposeOnLobby: dto.hideSensitivePurposeOnLobby }),
        ...(dto.requireHostApproval !== undefined && { requireHostApproval: dto.requireHostApproval }),
        ...(dto.badgePrefix !== undefined && { badgePrefix: dto.badgePrefix.trim() || 'V' }),
        ...(dto.retentionDays !== undefined && { retentionDays: dto.retentionDays }),
        ...(dto.locations !== undefined && { locations: dto.locations }),
      },
    });
    await this.audit.logTenant(tenant, 'reception.settings.updated', tenant.org.name);
    return { settings };
  }

  async getOverviewReport(tenant: TenantContext) {
    const [visitors, appointments] = await Promise.all([
      this.prisma.receptionVisitor.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.receptionAppointment.findMany({ where: { organizationId: tenant.org.id } }),
    ]);

    const byStatus = (s: string) => visitors.filter((v) => v.status === s).length;
    const durations = visitors
      .filter((v) => v.checkedInAt && v.checkedOutAt)
      .map((v) => Math.max(0, Math.round((v.checkedOutAt!.getTime() - v.checkedInAt!.getTime()) / 1000)));
    const avgVisitSeconds = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;

    return {
      summary: {
        totalVisitors: visitors.length,
        onSiteCount: byStatus('checked_in'),
        expectedCount: byStatus('expected'),
        awaitingApprovalCount: byStatus('awaiting_approval'),
        checkedOutCount: byStatus('checked_out'),
        declinedCount: byStatus('declined'),
        noShowCount: byStatus('no_show'),
        upcomingAppointmentsCount: appointments.filter((a) => ['scheduled', 'confirmed', 'rescheduled'].includes(a.status)).length,
        avgVisitSeconds,
      },
    };
  }
}
