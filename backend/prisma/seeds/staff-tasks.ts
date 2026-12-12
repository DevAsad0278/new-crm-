import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

export default async function seedStaffTasks(prisma: PrismaClient) {
  const tasks = loadSeed<any[]>('staffTasks');
  const users = await prisma.user.findMany({ select: { id: true, name: true } });
  const userByName = new Map(users.map((u) => [u.name.toLowerCase(), u.id]));

  // Seed default team & project for Meridian
  const teamOps = await prisma.staffTaskTeam.upsert({
    where: { organizationId_name: { organizationId: 'org_meridian', name: 'Workplace & Delivery' } },
    update: {},
    create: {
      id: 'team_meridian_ops',
      organizationId: 'org_meridian',
      name: 'Workplace & Delivery',
      department: 'Workplace Operations',
      leadUserId: userByName.get('morgan ellis') ?? null,
      leadName: 'Morgan Ellis',
    },
  });

  for (const memberName of ['Morgan Ellis', 'Riley Chen', 'Eva Chen', 'Noah Williams']) {
    const uid = userByName.get(memberName.toLowerCase());
    if (uid) {
      await prisma.staffTaskTeamMember.upsert({
        where: { teamId_userId: { teamId: teamOps.id, userId: uid } },
        update: {},
        create: {
          teamId: teamOps.id,
          userId: uid,
          role: memberName === 'Morgan Ellis' ? 'lead' : 'member',
        },
      });
    }
  }

  const projectQ4 = await prisma.staffTaskProject.upsert({
    where: { id: 'proj_meridian_q4' },
    update: {},
    create: {
      id: 'proj_meridian_q4',
      organizationId: 'org_meridian',
      name: 'Q4 Operational Readiness',
      description: 'Year-end client reporting, vendor audits, and front-desk compliance.',
      department: 'Client Delivery',
      status: 'active',
      ownerId: userByName.get('morgan ellis') ?? null,
      ownerName: 'Morgan Ellis',
    },
  });

  await prisma.staffTaskSettings.upsert({
    where: { organizationId: 'org_meridian' },
    update: {},
    create: {
      organizationId: 'org_meridian',
      requireReviewForCompliance: true,
      allowSelfComplete: true,
      categories: ['Operations', 'Client Reporting', 'Onboarding', 'Compliance', 'Facilities'],
    },
  });

  for (const t of tasks) {
    const assigneeId = userByName.get(String(t.assigneeName).toLowerCase()) ?? t.assigneeId;
    const createdById = userByName.get(String(t.createdByName).toLowerCase()) ?? null;

    const data = {
      organizationId: t.organizationId,
      title: t.title,
      description: t.description ?? '',
      assigneeName: t.assigneeName,
      assigneeId,
      createdById,
      createdByName: t.createdByName,
      department: t.department ?? '',
      category: t.category ?? 'Operations',
      priority: t.priority ?? 'medium',
      status: t.status ?? 'todo',
      startAt: t.startAt,
      dueAt: t.dueAt,
      progress: t.progress ?? 0,
      requiresReview: Boolean(t.requiresReview),
      reviewNote: t.reviewNote ?? null,
      projectId: projectQ4.id,
      teamId: teamOps.id,
      relatedModule: t.relatedRecord?.module ?? null,
      relatedLabel: t.relatedRecord?.label ?? null,
      relatedHref: t.relatedRecord?.href ?? null,
      sharedWithUserIds: [],
    };

    await prisma.staffTask.upsert({
      where: { id: t.id },
      update: data,
      create: { id: t.id, ...data },
    });

    for (const [idx, c] of (t.checklist ?? []).entries()) {
      await prisma.staffTaskChecklistItem.upsert({
        where: { id: c.id },
        update: { label: c.label, done: Boolean(c.done), sortOrder: idx },
        create: { id: c.id, taskId: t.id, label: c.label, done: Boolean(c.done), sortOrder: idx },
      });
    }

    for (const cm of t.comments ?? []) {
      await prisma.staffTaskComment.upsert({
        where: { id: cm.id },
        update: { body: cm.body },
        create: {
          id: cm.id,
          taskId: t.id,
          authorId: userByName.get(String(cm.authorName).toLowerCase()) ?? null,
          authorName: cm.authorName,
          authorRole: cm.authorRole ?? 'Member',
          body: cm.body,
          createdAt: d(cm.createdAt) ?? new Date(),
        },
      });
    }

    for (const act of t.activities ?? []) {
      await prisma.staffTaskActivity.upsert({
        where: { id: act.id },
        update: { summary: act.summary },
        create: {
          id: act.id,
          taskId: t.id,
          actorName: act.actorName,
          summary: act.summary,
          timestamp: d(act.timestamp) ?? new Date(),
        },
      });
    }
  }
}
