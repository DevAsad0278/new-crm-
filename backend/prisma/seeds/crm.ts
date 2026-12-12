import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

export default async function seed(prisma: PrismaClient) {
  const leads = loadSeed<any[]>('crmLeads');
  for (const l of leads) {
    await prisma.crmLead.upsert({
      where: { id: l.id },
      update: {
        organizationId: l.organizationId,
        name: l.name,
        company: l.company,
        email: l.email,
        phone: l.phone ?? '',
        source: l.source ?? 'Inbound Web',
        ownerName: l.ownerName,
        stage: l.stage,
        priority: l.priority ?? 'medium',
        estimatedValue: Number(l.estimatedValue ?? 0),
        currency: l.currency ?? 'USD',
        lastActivityAt: d(l.lastActivityAt) ?? new Date(),
        nextFollowUpAt: d(l.nextFollowUpAt) ?? null,
      },
      create: {
        id: l.id,
        organizationId: l.organizationId,
        name: l.name,
        company: l.company,
        email: l.email,
        phone: l.phone ?? '',
        source: l.source ?? 'Inbound Web',
        ownerName: l.ownerName,
        stage: l.stage,
        priority: l.priority ?? 'medium',
        estimatedValue: Number(l.estimatedValue ?? 0),
        currency: l.currency ?? 'USD',
        lastActivityAt: d(l.lastActivityAt) ?? new Date(),
        nextFollowUpAt: d(l.nextFollowUpAt) ?? null,
      },
    });

    for (const n of l.notes ?? []) {
      await prisma.crmLeadNote.upsert({
        where: { id: n.id },
        update: { body: n.body, authorName: n.authorName },
        create: {
          id: n.id,
          organizationId: l.organizationId,
          leadId: l.id,
          authorName: n.authorName,
          body: n.body,
          createdAt: d(n.createdAt) ?? new Date(),
        },
      });
    }

    for (const [idx, h] of (l.stageHistory ?? []).entries()) {
      const histId = `${l.id}_sh_${idx}`;
      await prisma.crmLeadStageHistory.upsert({
        where: { id: histId },
        update: { stage: h.stage, changedBy: h.changedBy },
        create: {
          id: histId,
          organizationId: l.organizationId,
          leadId: l.id,
          stage: h.stage,
          changedBy: h.changedBy,
          changedAt: d(h.changedAt) ?? new Date(),
        },
      });
    }
  }

  for (const c of loadSeed<any[]>('crmContacts')) {
    await prisma.crmContact.upsert({
      where: { id: c.id },
      update: {
        organizationId: c.organizationId,
        name: c.name,
        role: c.role ?? '',
        company: c.company,
        email: c.email,
        phone: c.phone ?? '',
        ownerName: c.ownerName,
        status: c.status ?? 'active',
      },
      create: {
        id: c.id,
        organizationId: c.organizationId,
        name: c.name,
        role: c.role ?? '',
        company: c.company,
        email: c.email,
        phone: c.phone ?? '',
        ownerName: c.ownerName,
        status: c.status ?? 'active',
      },
    });
  }

  for (const co of loadSeed<any[]>('crmCompanies')) {
    await prisma.crmCompany.upsert({
      where: { id: co.id },
      update: {
        organizationId: co.organizationId,
        name: co.name,
        industry: co.industry ?? '',
        website: co.website ?? '',
        accountOwner: co.accountOwner,
        openDeals: Number(co.openDeals ?? 0),
        totalPipelineValue: Number(co.totalPipelineValue ?? 0),
        currency: co.currency ?? 'USD',
      },
      create: {
        id: co.id,
        organizationId: co.organizationId,
        name: co.name,
        industry: co.industry ?? '',
        website: co.website ?? '',
        accountOwner: co.accountOwner,
        openDeals: Number(co.openDeals ?? 0),
        totalPipelineValue: Number(co.totalPipelineValue ?? 0),
        currency: co.currency ?? 'USD',
      },
    });
  }

  for (const a of loadSeed<any[]>('crmActivities')) {
    await prisma.crmActivity.upsert({
      where: { id: a.id },
      update: {
        organizationId: a.organizationId,
        type: a.type,
        subject: a.subject,
        leadName: a.leadName ?? '',
        ownerName: a.ownerName,
        dueAt: d(a.dueAt) ?? new Date(),
        status: a.status ?? 'upcoming',
      },
      create: {
        id: a.id,
        organizationId: a.organizationId,
        type: a.type,
        subject: a.subject,
        leadName: a.leadName ?? '',
        ownerName: a.ownerName,
        dueAt: d(a.dueAt) ?? new Date(),
        status: a.status ?? 'upcoming',
      },
    });
  }

  // Default automation rules for CRM-enabled organizations
  const defaultRules = [
    {
      key: 'round_robin_routing',
      name: 'Round-robin inbound lead routing',
      description: 'Assigns new web inquiries to active sales managers.',
      enabled: true,
    },
    {
      key: 'followup_48h_reminder',
      name: '48-hour follow-up reminder',
      description: 'Notifies lead owner if no activity is logged within 48 hours.',
      enabled: true,
    },
  ];
  for (const orgId of ['org_meridian', 'org_vertex']) {
    for (const r of defaultRules) {
      await prisma.crmAutomationRule.upsert({
        where: { organizationId_key: { organizationId: orgId, key: r.key } },
        update: {},
        create: { organizationId: orgId, ...r },
      });
    }
  }
}
