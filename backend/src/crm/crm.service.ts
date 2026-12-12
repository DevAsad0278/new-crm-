import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, AuditService, dateOnly, hasPermission, iso, num, parseDate, stripNull, TenantContext } from '../common';
import {
  CreateActivityDto,
  CreateCompanyDto,
  CreateContactDto,
  CreateLeadDto,
  CreateTaskDto,
  LEAD_STAGES,
  UpdateActivityDto,
  UpdateAutomationRuleDto,
  UpdateContactDto,
  UpdateLeadDto,
} from './crm.dto';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '••••@••••';
  return `${local.slice(0, 2)}•••@${domain}`;
}

function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••';
  return `••• ••• ${trimmed.slice(-4)}`;
}

@Injectable()
export class CrmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private serializeLead(lead: any, canViewPii: boolean) {
    return stripNull({
      id: lead.id,
      organizationId: lead.organizationId,
      name: lead.name,
      company: lead.company,
      email: canViewPii ? lead.email : maskEmail(lead.email),
      phone: canViewPii ? lead.phone : maskPhone(lead.phone),
      source: lead.source,
      ownerName: lead.ownerName,
      stage: lead.stage,
      priority: lead.priority,
      estimatedValue: num(lead.estimatedValue),
      currency: lead.currency,
      lastActivityAt: iso(lead.lastActivityAt)!,
      nextFollowUpAt: dateOnly(lead.nextFollowUpAt) ?? dateOnly(lead.createdAt)!,
      notes: (lead.notes ?? []).map((n: any) => ({
        id: n.id,
        authorName: n.authorName,
        body: n.body,
        createdAt: iso(n.createdAt)!,
      })),
      stageHistory: (lead.stageHistory ?? []).map((h: any) => ({
        stage: h.stage,
        changedBy: h.changedBy,
        changedAt: iso(h.changedAt)!,
      })),
    });
  }

  private serializeContact(c: any, canViewPii: boolean) {
    return stripNull({
      id: c.id,
      organizationId: c.organizationId,
      name: c.name,
      role: c.role,
      company: c.company,
      email: canViewPii ? c.email : maskEmail(c.email),
      phone: canViewPii ? c.phone : maskPhone(c.phone),
      ownerName: c.ownerName,
      status: c.status,
    });
  }

  private serializeCompany(co: any) {
    return stripNull({
      id: co.id,
      organizationId: co.organizationId,
      name: co.name,
      industry: co.industry,
      website: co.website,
      accountOwner: co.accountOwner,
      openDeals: co.openDeals,
      totalPipelineValue: num(co.totalPipelineValue),
      currency: co.currency,
    });
  }

  private serializeActivity(a: any) {
    return stripNull({
      id: a.id,
      organizationId: a.organizationId,
      type: a.type,
      subject: a.subject,
      leadId: a.leadId,
      leadName: a.leadName,
      ownerName: a.ownerName,
      dueAt: iso(a.dueAt)!,
      status: a.status,
    });
  }

  async listLeads(tenant: TenantContext, query?: { stage?: string; search?: string }) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'crm.contact.pii');
    const where: any = { organizationId: tenant.org.id };
    if (query?.stage) where.stage = query.stage;
    if (query?.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { company: { contains: query.search, mode: 'insensitive' } },
        { ownerName: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const items = await this.prisma.crmLead.findMany({
      where,
      include: {
        notes: { orderBy: { createdAt: 'desc' } },
        stageHistory: { orderBy: { changedAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { items: items.map((l) => this.serializeLead(l, canViewPii)) };
  }

  async getLead(tenant: TenantContext, id: string) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'crm.contact.pii');
    const lead = await this.prisma.crmLead.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: {
        notes: { orderBy: { createdAt: 'desc' } },
        stageHistory: { orderBy: { changedAt: 'asc' } },
      },
    });
    if (!lead) throw ApiError.notFound('Lead not found.');
    return { lead: this.serializeLead(lead, canViewPii) };
  }

  async createLead(tenant: TenantContext, dto: CreateLeadDto) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'crm.contact.pii');
    const now = new Date();
    const nextFollowUp = parseDate(dto.nextFollowUpAt) ?? new Date(now.getTime() + 7 * 86400_000);
    const lead = await this.prisma.crmLead.create({
      data: {
        organizationId: tenant.org.id,
        name: dto.name.trim(),
        company: dto.company.trim(),
        email: dto.email?.trim() || 'contact@example.com',
        phone: dto.phone?.trim() || '',
        source: dto.source ?? 'Inbound Web',
        ownerName: dto.ownerName?.trim() || tenant.user.name,
        stage: 'new',
        priority: dto.priority ?? 'medium',
        estimatedValue: num(dto.estimatedValue ?? 0),
        currency: tenant.org.currency,
        lastActivityAt: now,
        nextFollowUpAt: nextFollowUp,
        stageHistory: {
          create: {
            organizationId: tenant.org.id,
            stage: 'new',
            changedBy: tenant.user.name,
            changedAt: now,
          },
        },
      },
      include: {
        notes: { orderBy: { createdAt: 'desc' } },
        stageHistory: { orderBy: { changedAt: 'asc' } },
      },
    });
    await this.audit.logTenant(tenant, 'crm.lead.created', lead.id, { name: lead.name, company: lead.company });
    return { lead: this.serializeLead(lead, canViewPii) };
  }

  async updateLead(tenant: TenantContext, id: string, dto: UpdateLeadDto) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'crm.contact.pii');
    const existing = await this.prisma.crmLead.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Lead not found.');

    const now = new Date();
    const updateData: any = { lastActivityAt: now };
    if (dto.name !== undefined) updateData.name = dto.name.trim();
    if (dto.company !== undefined) updateData.company = dto.company.trim();
    if (dto.email !== undefined) updateData.email = dto.email.trim();
    if (dto.phone !== undefined) updateData.phone = dto.phone.trim();
    if (dto.source !== undefined) updateData.source = dto.source;
    if (dto.ownerName !== undefined) updateData.ownerName = dto.ownerName.trim();
    if (dto.priority !== undefined) updateData.priority = dto.priority;
    if (dto.estimatedValue !== undefined) updateData.estimatedValue = num(dto.estimatedValue);
    if (dto.nextFollowUpAt !== undefined) {
      const parsed = parseDate(dto.nextFollowUpAt);
      if (!parsed) throw ApiError.validation('Invalid nextFollowUpAt date.', { nextFollowUpAt: 'Invalid date' });
      updateData.nextFollowUpAt = parsed;
    }

    const stageChanged = dto.stage !== undefined && dto.stage !== existing.stage;
    if (stageChanged) updateData.stage = dto.stage;

    const lead = await this.prisma.$transaction(async (tx) => {
      if (stageChanged) {
        await tx.crmLeadStageHistory.create({
          data: {
            organizationId: tenant.org.id,
            leadId: existing.id,
            stage: dto.stage!,
            changedBy: tenant.user.name,
            changedAt: now,
          },
        });
      }
      if (dto.note?.trim()) {
        await tx.crmLeadNote.create({
          data: {
            organizationId: tenant.org.id,
            leadId: existing.id,
            authorName: tenant.user.name,
            body: dto.note.trim(),
            createdAt: now,
          },
        });
      }
      return tx.crmLead.update({
        where: { id: existing.id },
        data: updateData,
        include: {
          notes: { orderBy: { createdAt: 'desc' } },
          stageHistory: { orderBy: { changedAt: 'asc' } },
        },
      });
    });

    if (stageChanged) {
      await this.audit.logTenant(tenant, 'crm.lead.stage_changed', lead.id, {
        from: existing.stage,
        to: dto.stage!,
      });
    }
    return { lead: this.serializeLead(lead, canViewPii) };
  }

  async deleteLead(tenant: TenantContext, id: string) {
    const existing = await this.prisma.crmLead.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Lead not found.');
    await this.prisma.crmLead.delete({ where: { id: existing.id } });
    await this.audit.logTenant(tenant, 'crm.lead.deleted', id, { name: existing.name });
    return { deleted: true };
  }

  async listContacts(tenant: TenantContext) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'crm.contact.pii');
    const items = await this.prisma.crmContact.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { createdAt: 'desc' },
    });
    return { items: items.map((c) => this.serializeContact(c, canViewPii)) };
  }

  async createContact(tenant: TenantContext, dto: CreateContactDto) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'crm.contact.pii');
    const contact = await this.prisma.crmContact.create({
      data: {
        organizationId: tenant.org.id,
        name: dto.name.trim(),
        role: dto.role?.trim() ?? '',
        company: dto.company.trim(),
        email: dto.email.trim(),
        phone: dto.phone?.trim() ?? '',
        ownerName: dto.ownerName?.trim() || tenant.user.name,
        status: dto.status ?? 'active',
      },
    });
    await this.audit.logTenant(tenant, 'crm.contact.created', contact.id, { name: contact.name });
    return { contact: this.serializeContact(contact, canViewPii) };
  }

  async updateContact(tenant: TenantContext, id: string, dto: UpdateContactDto) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'crm.contact.pii');
    const existing = await this.prisma.crmContact.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Contact not found.');
    const contact = await this.prisma.crmContact.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.role !== undefined ? { role: dto.role.trim() } : {}),
        ...(dto.company !== undefined ? { company: dto.company.trim() } : {}),
        ...(dto.email !== undefined ? { email: dto.email.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.ownerName !== undefined ? { ownerName: dto.ownerName.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
    return { contact: this.serializeContact(contact, canViewPii) };
  }

  async listCompanies(tenant: TenantContext) {
    const items = await this.prisma.crmCompany.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { createdAt: 'desc' },
    });
    return { items: items.map((c) => this.serializeCompany(c)) };
  }

  async createCompany(tenant: TenantContext, dto: CreateCompanyDto) {
    const company = await this.prisma.crmCompany.create({
      data: {
        organizationId: tenant.org.id,
        name: dto.name.trim(),
        industry: dto.industry?.trim() ?? '',
        website: dto.website?.trim() ?? '',
        accountOwner: dto.accountOwner?.trim() || tenant.user.name,
        openDeals: dto.openDeals ?? 0,
        totalPipelineValue: num(dto.totalPipelineValue ?? 0),
        currency: tenant.org.currency,
      },
    });
    await this.audit.logTenant(tenant, 'crm.company.created', company.id, { name: company.name });
    return { company: this.serializeCompany(company) };
  }

  async listActivities(tenant: TenantContext, type?: string) {
    const where: any = { organizationId: tenant.org.id };
    if (type) where.type = type;
    const items = await this.prisma.crmActivity.findMany({
      where,
      orderBy: { dueAt: 'asc' },
    });
    return { items: items.map((a) => this.serializeActivity(a)) };
  }

  async createActivity(tenant: TenantContext, dto: CreateActivityDto) {
    const dueAt = parseDate(dto.dueAt) ?? new Date(Date.now() + 86400_000);
    const activity = await this.prisma.crmActivity.create({
      data: {
        organizationId: tenant.org.id,
        type: dto.type,
        subject: dto.subject.trim(),
        leadId: dto.leadId ?? null,
        leadName: dto.leadName?.trim() ?? '',
        ownerName: dto.ownerName?.trim() || tenant.user.name,
        dueAt,
        status: dto.status ?? 'upcoming',
      },
    });
    await this.audit.logTenant(tenant, 'crm.activity.created', activity.id, { type: activity.type, subject: activity.subject });
    return { activity: this.serializeActivity(activity) };
  }

  async updateActivity(tenant: TenantContext, id: string, dto: UpdateActivityDto) {
    const existing = await this.prisma.crmActivity.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Activity not found.');
    const data: any = {};
    if (dto.subject !== undefined) data.subject = dto.subject.trim();
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.leadName !== undefined) data.leadName = dto.leadName.trim();
    if (dto.ownerName !== undefined) data.ownerName = dto.ownerName.trim();
    if (dto.dueAt !== undefined) {
      const parsed = parseDate(dto.dueAt);
      if (!parsed) throw ApiError.validation('Invalid dueAt date.', { dueAt: 'Invalid date' });
      data.dueAt = parsed;
    }
    const activity = await this.prisma.crmActivity.update({ where: { id: existing.id }, data });
    return { activity: this.serializeActivity(activity) };
  }

  async listTasks(tenant: TenantContext) {
    return this.listActivities(tenant, 'task');
  }

  async createTask(tenant: TenantContext, dto: CreateTaskDto) {
    return this.createActivity(tenant, { ...dto, type: 'task' });
  }

  async listAutomationRules(tenant: TenantContext) {
    let items = await this.prisma.crmAutomationRule.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { createdAt: 'asc' },
    });
    if (items.length === 0) {
      const defaults = [
        {
          organizationId: tenant.org.id,
          key: 'round_robin_routing',
          name: 'Round-robin inbound lead routing',
          description: 'Assigns new web inquiries to active sales managers.',
          enabled: true,
        },
        {
          organizationId: tenant.org.id,
          key: 'followup_48h_reminder',
          name: '48-hour follow-up reminder',
          description: 'Notifies lead owner if no activity is logged within 48 hours.',
          enabled: true,
        },
      ];
      await this.prisma.crmAutomationRule.createMany({ data: defaults });
      items = await this.prisma.crmAutomationRule.findMany({
        where: { organizationId: tenant.org.id },
        orderBy: { createdAt: 'asc' },
      });
    }
    return {
      items: items.map((r) => ({
        id: r.id,
        organizationId: r.organizationId,
        key: r.key,
        name: r.name,
        description: r.description,
        enabled: r.enabled,
        updatedAt: iso(r.updatedAt)!,
      })),
    };
  }

  async updateAutomationRule(tenant: TenantContext, id: string, dto: UpdateAutomationRuleDto) {
    const existing = await this.prisma.crmAutomationRule.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Automation rule not found.');
    const rule = await this.prisma.crmAutomationRule.update({
      where: { id: existing.id },
      data: { enabled: dto.enabled },
    });
    await this.audit.logTenant(tenant, 'crm.automation.updated', rule.id, { key: rule.key, enabled: rule.enabled });
    return {
      rule: {
        id: rule.id,
        organizationId: rule.organizationId,
        key: rule.key,
        name: rule.name,
        description: rule.description,
        enabled: rule.enabled,
        updatedAt: iso(rule.updatedAt)!,
      },
    };
  }

  async getReports(tenant: TenantContext) {
    const [leads, activities] = await Promise.all([
      this.prisma.crmLead.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.crmActivity.findMany({ where: { organizationId: tenant.org.id } }),
    ]);

    const openLeads = leads.filter((l) => l.stage !== 'won' && l.stage !== 'lost');
    const wonLeads = leads.filter((l) => l.stage === 'won');
    const lostLeads = leads.filter((l) => l.stage === 'lost');
    const totalPipelineValue = openLeads.reduce((s, l) => s + num(l.estimatedValue), 0);
    const wonValue = wonLeads.reduce((s, l) => s + num(l.estimatedValue), 0);
    const conversionRate = leads.length ? Math.round((wonLeads.length / leads.length) * 100) : 0;

    const byStage = LEAD_STAGES.map((stage) => {
      const matching = leads.filter((l) => l.stage === stage);
      return {
        stage,
        count: matching.length,
        value: matching.reduce((s, l) => s + num(l.estimatedValue), 0),
      };
    });

    const sourceMap = new Map<string, { count: number; value: number }>();
    for (const l of leads) {
      const cur = sourceMap.get(l.source) ?? { count: 0, value: 0 };
      cur.count += 1;
      cur.value += num(l.estimatedValue);
      sourceMap.set(l.source, cur);
    }
    const bySource = Array.from(sourceMap.entries()).map(([source, v]) => ({ source, ...v }));

    return {
      currency: tenant.org.currency,
      totalLeads: leads.length,
      openLeads: openLeads.length,
      wonLeads: wonLeads.length,
      lostLeads: lostLeads.length,
      totalPipelineValue,
      wonValue,
      conversionRate,
      byStage,
      bySource,
      activitiesSummary: {
        total: activities.length,
        completed: activities.filter((a) => a.status === 'completed').length,
        overdue: activities.filter((a) => a.status === 'overdue').length,
        dueToday: activities.filter((a) => a.status === 'due_today').length,
        upcoming: activities.filter((a) => a.status === 'upcoming').length,
      },
    };
  }
}
