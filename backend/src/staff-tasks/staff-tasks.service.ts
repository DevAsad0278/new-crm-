import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError } from '../common/api-error';
import { AuditService } from '../common/audit.service';
import { TenantContext } from '../common/decorators';
import { iso, stripNull } from '../common/format';
import { hasPermission } from '../common/permissions';
import {
  AddTeamMemberDto,
  CreateChecklistItemDto,
  CreateCommentDto,
  CreateProjectDto,
  CreateTaskDto,
  CreateTeamDto,
  ReviewTaskDto,
  UpdateChecklistItemDto,
  UpdateProjectDto,
  UpdateStaffTaskSettingsDto,
  UpdateTaskDto,
  UpdateTeamDto,
} from './staff-tasks.dto';

const TASK_INCLUDE = {
  checklist: { orderBy: { sortOrder: 'asc' as const } },
  comments: { orderBy: { createdAt: 'asc' as const } },
  activities: { orderBy: { timestamp: 'desc' as const } },
};

const VALID_TASK_TRANSITIONS: Record<string, string[]> = {
  todo: ['in_progress', 'blocked', 'in_review', 'completed', 'cancelled'],
  in_progress: ['todo', 'blocked', 'in_review', 'completed', 'cancelled'],
  blocked: ['todo', 'in_progress', 'cancelled'],
  in_review: ['completed', 'in_progress', 'todo', 'blocked', 'cancelled'],
  completed: ['in_progress'],
  cancelled: ['todo'],
};

@Injectable()
export class StaffTasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private getEffectiveRole(tenant: TenantContext): 'admin' | 'manager' | 'staff' | 'observer' {
    if (tenant.membership.tasksRole === 'admin' || hasPermission(tenant.membership.permissions, 'staff_tasks.settings.manage')) {
      return 'admin';
    }
    if (
      tenant.membership.tasksRole === 'manager' ||
      hasPermission(tenant.membership.permissions, 'staff_tasks.task.assign') ||
      hasPermission(tenant.membership.permissions, 'staff_tasks.task.approve')
    ) {
      return 'manager';
    }
    if (tenant.membership.tasksRole === 'observer') return 'observer';
    return 'staff';
  }

  private canViewTask(tenant: TenantContext, task: { assigneeId: string; createdById: string | null; department: string; sharedWithUserIds: string[] }): boolean {
    const role = this.getEffectiveRole(tenant);
    if (role === 'admin') return true;
    if (task.assigneeId === tenant.user.id || task.createdById === tenant.user.id || task.sharedWithUserIds.includes(tenant.user.id)) {
      return true;
    }
    if (role === 'manager') {
      // Managers can view tasks in their department or org-wide if no department restriction
      if (!tenant.membership.department || !task.department || task.department === tenant.membership.department) {
        return true;
      }
      return true; // Managers with assign/approve scope can oversee operational tasks
    }
    return false;
  }

  private serializeTask(t: any) {
    return stripNull({
      id: t.id,
      organizationId: t.organizationId,
      title: t.title,
      description: t.description,
      assigneeName: t.assigneeName,
      assigneeId: t.assigneeId,
      createdByName: t.createdByName,
      department: t.department,
      category: t.category,
      priority: t.priority,
      status: t.status,
      startAt: t.startAt,
      dueAt: t.dueAt,
      progress: t.progress,
      requiresReview: t.requiresReview,
      reviewNote: t.reviewNote,
      projectId: t.projectId,
      teamId: t.teamId,
      relatedRecord:
        t.relatedModule && t.relatedLabel && t.relatedHref
          ? { module: t.relatedModule, label: t.relatedLabel, href: t.relatedHref }
          : undefined,
      checklist: (t.checklist ?? []).map((c: any) => ({ id: c.id, label: c.label, done: c.done })),
      comments: (t.comments ?? []).map((cm: any) => ({
        id: cm.id,
        authorName: cm.authorName,
        authorRole: cm.authorRole,
        body: cm.body,
        createdAt: iso(cm.createdAt),
      })),
      activities: (t.activities ?? []).map((a: any) => ({
        id: a.id,
        actorName: a.actorName,
        summary: a.summary,
        timestamp: iso(a.timestamp),
      })),
    });
  }

  private async resolveOrgMember(organizationId: string, assigneeId?: string, assigneeName?: string) {
    if (assigneeId) {
      const m = await this.prisma.membership.findFirst({
        where: { organizationId, userId: assigneeId, status: 'active' },
        include: { user: { select: { id: true, name: true } } },
      });
      if (!m) {
        throw ApiError.validation('Assignee must be an active member of this organization.', {
          assigneeId: 'Member not found in organization.',
        });
      }
      return { userId: m.userId, name: m.user.name, department: m.department };
    }
    if (assigneeName) {
      const m = await this.prisma.membership.findFirst({
        where: {
          organizationId,
          status: 'active',
          user: { name: { equals: assigneeName.trim(), mode: 'insensitive' } },
        },
        include: { user: { select: { id: true, name: true } } },
      });
      if (!m) {
        throw ApiError.validation(`Assignee "${assigneeName}" is not an active member of this organization.`, {
          assigneeName: 'Member not found in organization.',
        });
      }
      return { userId: m.userId, name: m.user.name, department: m.department };
    }
    return null;
  }

  private async ensureSettings(organizationId: string) {
    return this.prisma.staffTaskSettings.upsert({
      where: { organizationId },
      update: {},
      create: {
        organizationId,
        requireReviewForCompliance: true,
        allowSelfComplete: true,
        categories: ['Operations', 'Client Reporting', 'Onboarding', 'Compliance', 'Facilities'],
      },
    });
  }

  async listTasks(
    tenant: TenantContext,
    filters: {
      status?: string;
      priority?: string;
      assigneeId?: string;
      createdById?: string;
      department?: string;
      category?: string;
      projectId?: string;
      teamId?: string;
      search?: string;
    },
  ) {
    const where: any = { organizationId: tenant.org.id };
    if (filters.status) where.status = filters.status;
    if (filters.priority) where.priority = filters.priority;
    if (filters.assigneeId) where.assigneeId = filters.assigneeId;
    if (filters.createdById) where.createdById = filters.createdById;
    if (filters.department) where.department = filters.department;
    if (filters.category) where.category = filters.category;
    if (filters.projectId) where.projectId = filters.projectId;
    if (filters.teamId) where.teamId = filters.teamId;
    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
        { assigneeName: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const rows = await this.prisma.staffTask.findMany({
      where,
      include: TASK_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    const visible = rows.filter((t) => this.canViewTask(tenant, t));
    return { items: visible.map((t) => this.serializeTask(t)) };
  }

  async getTask(tenant: TenantContext, id: string) {
    const task = await this.prisma.staffTask.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: TASK_INCLUDE,
    });
    if (!task) throw ApiError.notFound('Task not found.');
    if (!this.canViewTask(tenant, task)) throw ApiError.denied('You do not have access to this task.');
    return { task: this.serializeTask(task) };
  }

  async createTask(tenant: TenantContext, dto: CreateTaskDto) {
    const resolved = await this.resolveOrgMember(tenant.org.id, dto.assigneeId, dto.assigneeName);
    const assignee = resolved ?? {
      userId: tenant.user.id,
      name: tenant.user.name,
      department: tenant.membership.department || 'Operations',
    };

    if (dto.projectId) {
      const proj = await this.prisma.staffTaskProject.findFirst({
        where: { id: dto.projectId, organizationId: tenant.org.id },
      });
      if (!proj) throw ApiError.notFound('Project not found in this organization.');
    }
    if (dto.teamId) {
      const team = await this.prisma.staffTaskTeam.findFirst({
        where: { id: dto.teamId, organizationId: tenant.org.id },
      });
      if (!team) throw ApiError.notFound('Team not found in this organization.');
    }

    const task = await this.prisma.staffTask.create({
      data: {
        organizationId: tenant.org.id,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? '',
        assigneeId: assignee.userId,
        assigneeName: assignee.name,
        createdById: tenant.user.id,
        createdByName: tenant.user.name,
        department: dto.department?.trim() || assignee.department || 'Operations',
        category: dto.category?.trim() || 'Operations',
        priority: dto.priority ?? 'medium',
        status: 'todo',
        startAt: dto.startAt ?? new Date().toISOString().slice(0, 10),
        dueAt: dto.dueAt,
        progress: 0,
        requiresReview: Boolean(dto.requiresReview),
        projectId: dto.projectId ?? null,
        teamId: dto.teamId ?? null,
        sharedWithUserIds: [],
        checklist: dto.checklist?.length
          ? { create: dto.checklist.map((label, idx) => ({ label, done: false, sortOrder: idx })) }
          : undefined,
        activities: {
          create: {
            actorName: tenant.user.name,
            summary: `Created task and assigned to ${assignee.name}`,
          },
        },
      },
      include: TASK_INCLUDE,
    });

    if (assignee.userId !== tenant.user.id) {
      await this.prisma.notification.create({
        data: {
          organizationId: tenant.org.id,
          userId: assignee.userId,
          title: 'New task assigned',
          message: `${tenant.user.name} assigned "${task.title}" to you (due ${task.dueAt}).`,
          category: 'staff_tasks',
          href: `/staff-tasks/tasks/${task.id}`,
        },
      });
    }

    await this.audit.logTenant(tenant, 'staff_tasks.task.created', task.title);
    return { task: this.serializeTask(task) };
  }

  async updateTask(tenant: TenantContext, id: string, dto: UpdateTaskDto) {
    const existing = await this.prisma.staffTask.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: TASK_INCLUDE,
    });
    if (!existing) throw ApiError.notFound('Task not found.');
    if (!this.canViewTask(tenant, existing)) throw ApiError.denied('You do not have access to this task.');

    const updates: any = {};
    const activitiesToCreate: { actorName: string; summary: string }[] = [];

    if (dto.title !== undefined) updates.title = dto.title.trim();
    if (dto.description !== undefined) updates.description = dto.description.trim();
    if (dto.priority !== undefined) updates.priority = dto.priority;
    if (dto.dueAt !== undefined) updates.dueAt = dto.dueAt;
    if (dto.reviewNote !== undefined) updates.reviewNote = dto.reviewNote;
    if (dto.progress !== undefined) updates.progress = dto.progress;

    // Assignee change
    if (dto.assigneeId || dto.assigneeName) {
      if (!hasPermission(tenant.membership.permissions, 'staff_tasks.task.assign')) {
        throw ApiError.denied('Permission staff_tasks.task.assign required to reassign tasks.');
      }
      const nextAssignee = await this.resolveOrgMember(tenant.org.id, dto.assigneeId, dto.assigneeName);
      if (nextAssignee && nextAssignee.userId !== existing.assigneeId) {
        updates.assigneeId = nextAssignee.userId;
        updates.assigneeName = nextAssignee.name;
        activitiesToCreate.push({
          actorName: tenant.user.name,
          summary: `Reassigned task to ${nextAssignee.name}`,
        });
        await this.prisma.notification.create({
          data: {
            organizationId: tenant.org.id,
            userId: nextAssignee.userId,
            title: 'Task assigned to you',
            message: `${tenant.user.name} assigned "${existing.title}" to you.`,
            category: 'staff_tasks',
            href: `/staff-tasks/tasks/${existing.id}`,
          },
        });
      }
    }

    // Status transition
    if (dto.status && dto.status !== existing.status) {
      const allowed = VALID_TASK_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(dto.status)) {
        throw ApiError.validation(`Cannot transition task from ${existing.status} to ${dto.status}.`, {
          status: 'Invalid status transition.',
        });
      }
      if (dto.status === 'completed' && existing.requiresReview && !hasPermission(tenant.membership.permissions, 'staff_tasks.task.approve')) {
        throw ApiError.denied('Only a manager with approval permission can mark reviewed tasks completed.');
      }
      updates.status = dto.status;
      if (dto.status === 'completed') updates.progress = 100;

      activitiesToCreate.push({
        actorName: tenant.user.name,
        summary: `Changed status from ${existing.status.replace('_', ' ')} to ${dto.status.replace('_', ' ')}`,
      });

      if (dto.status === 'in_review' && existing.createdById && existing.createdById !== tenant.user.id) {
        await this.prisma.notification.create({
          data: {
            organizationId: tenant.org.id,
            userId: existing.createdById,
            title: 'Task submitted for review',
            message: `${tenant.user.name} submitted "${existing.title}" for manager review.`,
            category: 'staff_tasks',
            href: `/staff-tasks/tasks/${existing.id}`,
          },
        });
      } else if (dto.status === 'completed' && existing.status === 'in_review' && existing.assigneeId !== tenant.user.id) {
        await this.prisma.notification.create({
          data: {
            organizationId: tenant.org.id,
            userId: existing.assigneeId,
            title: 'Task approved',
            message: `${tenant.user.name} approved completion of "${existing.title}".`,
            category: 'staff_tasks',
            href: `/staff-tasks/tasks/${existing.id}`,
          },
        });
      } else if (existing.status === 'in_review' && (dto.status === 'in_progress' || dto.status === 'todo') && existing.assigneeId !== tenant.user.id) {
        await this.prisma.notification.create({
          data: {
            organizationId: tenant.org.id,
            userId: existing.assigneeId,
            title: 'Task returned for revision',
            message: `${tenant.user.name} returned "${existing.title}"${dto.reviewNote ? `: ${dto.reviewNote}` : '.'}`,
            category: 'staff_tasks',
            href: `/staff-tasks/tasks/${existing.id}`,
          },
        });
      }
    }

    // Checklist toggle
    if (dto.toggleChecklistId) {
      const item = existing.checklist.find((c) => c.id === dto.toggleChecklistId);
      if (!item) throw ApiError.notFound('Checklist item not found.');
      await this.prisma.staffTaskChecklistItem.update({
        where: { id: item.id },
        data: { done: !item.done },
      });
      const doneCount = existing.checklist.filter((c) => (c.id === item.id ? !item.done : c.done)).length;
      if (existing.checklist.length > 0 && dto.status !== 'completed') {
        updates.progress = Math.round((doneCount / existing.checklist.length) * 100);
      }
    }

    // Comment
    if (dto.comment?.trim()) {
      await this.prisma.staffTaskComment.create({
        data: {
          taskId: existing.id,
          authorId: tenant.user.id,
          authorName: tenant.user.name,
          authorRole: tenant.membership.roles[0] ?? 'Member',
          body: dto.comment.trim(),
        },
      });
    }

    if (activitiesToCreate.length > 0) {
      await this.prisma.staffTaskActivity.createMany({
        data: activitiesToCreate.map((a) => ({ taskId: existing.id, ...a })),
      });
    }

    const updated = await this.prisma.staffTask.update({
      where: { id: existing.id },
      data: updates,
      include: TASK_INCLUDE,
    });

    if (dto.status && dto.status !== existing.status) {
      await this.audit.logTenant(tenant, `staff_tasks.task.${dto.status}`, updated.title);
    }

    return { task: this.serializeTask(updated) };
  }

  async submitForReview(tenant: TenantContext, id: string) {
    return this.updateTask(tenant, id, { status: 'in_review' });
  }

  async approveTask(tenant: TenantContext, id: string, dto: ReviewTaskDto) {
    return this.updateTask(tenant, id, { status: 'completed', reviewNote: dto.reviewNote });
  }

  async returnTask(tenant: TenantContext, id: string, dto: ReviewTaskDto) {
    const existing = await this.prisma.staffTask.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Task not found.');
    if (existing.status !== 'in_review') {
      throw ApiError.validation('Only tasks in review can be returned.', { status: 'Task is not in review.' });
    }
    return this.updateTask(tenant, id, { status: 'in_progress', reviewNote: dto.reviewNote });
  }

  async addComment(tenant: TenantContext, id: string, dto: CreateCommentDto) {
    const existing = await this.prisma.staffTask.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Task not found.');
    if (!this.canViewTask(tenant, existing)) throw ApiError.denied('You do not have access to this task.');

    const comment = await this.prisma.staffTaskComment.create({
      data: {
        taskId: existing.id,
        authorId: tenant.user.id,
        authorName: tenant.user.name,
        authorRole: tenant.membership.roles[0] ?? 'Member',
        body: dto.body.trim(),
      },
    });
    const task = await this.prisma.staffTask.findUnique({ where: { id: existing.id }, include: TASK_INCLUDE });
    return {
      comment: { id: comment.id, authorName: comment.authorName, authorRole: comment.authorRole, body: comment.body, createdAt: iso(comment.createdAt) },
      task: this.serializeTask(task),
    };
  }

  async addChecklistItem(tenant: TenantContext, id: string, dto: CreateChecklistItemDto) {
    const existing = await this.prisma.staffTask.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: { checklist: true },
    });
    if (!existing) throw ApiError.notFound('Task not found.');
    if (!this.canViewTask(tenant, existing)) throw ApiError.denied('You do not have access to this task.');

    const item = await this.prisma.staffTaskChecklistItem.create({
      data: { taskId: existing.id, label: dto.label.trim(), done: false, sortOrder: existing.checklist.length },
    });
    const task = await this.prisma.staffTask.findUnique({ where: { id: existing.id }, include: TASK_INCLUDE });
    return { item: { id: item.id, label: item.label, done: item.done }, task: this.serializeTask(task) };
  }

  async updateChecklistItem(tenant: TenantContext, id: string, itemId: string, dto: UpdateChecklistItemDto) {
    const existing = await this.prisma.staffTask.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: { checklist: true },
    });
    if (!existing) throw ApiError.notFound('Task not found.');
    if (!this.canViewTask(tenant, existing)) throw ApiError.denied('You do not have access to this task.');

    const item = existing.checklist.find((c) => c.id === itemId);
    if (!item) throw ApiError.notFound('Checklist item not found.');

    const updatedItem = await this.prisma.staffTaskChecklistItem.update({
      where: { id: item.id },
      data: {
        ...(dto.done !== undefined && { done: dto.done }),
        ...(dto.label !== undefined && { label: dto.label.trim() }),
      },
    });

    const checklist = await this.prisma.staffTaskChecklistItem.findMany({ where: { taskId: existing.id } });
    const doneCount = checklist.filter((c) => c.done).length;
    if (checklist.length > 0 && existing.status !== 'completed') {
      await this.prisma.staffTask.update({
        where: { id: existing.id },
        data: { progress: Math.round((doneCount / checklist.length) * 100) },
      });
    }

    const task = await this.prisma.staffTask.findUnique({ where: { id: existing.id }, include: TASK_INCLUDE });
    return { item: { id: updatedItem.id, label: updatedItem.label, done: updatedItem.done }, task: this.serializeTask(task) };
  }

  // Projects
  async listProjects(tenant: TenantContext) {
    const items = await this.prisma.staffTaskProject.findMany({
      where: { organizationId: tenant.org.id },
      include: { _count: { select: { tasks: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async createProject(tenant: TenantContext, dto: CreateProjectDto) {
    const project = await this.prisma.staffTaskProject.create({
      data: {
        organizationId: tenant.org.id,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? '',
        department: dto.department?.trim() || tenant.membership.department || 'Operations',
        ownerId: tenant.user.id,
        ownerName: tenant.user.name,
      },
    });
    return { project };
  }

  async updateProject(tenant: TenantContext, id: string, dto: UpdateProjectDto) {
    const existing = await this.prisma.staffTaskProject.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Project not found.');
    const project = await this.prisma.staffTaskProject.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.description !== undefined && { description: dto.description.trim() }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
    });
    return { project };
  }

  // Teams
  async listTeams(tenant: TenantContext) {
    const items = await this.prisma.staffTaskTeam.findMany({
      where: { organizationId: tenant.org.id },
      include: { members: true, _count: { select: { tasks: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return { items };
  }

  async createTeam(tenant: TenantContext, dto: CreateTeamDto) {
    let leadName = '';
    if (dto.leadUserId) {
      const m = await this.resolveOrgMember(tenant.org.id, dto.leadUserId);
      leadName = m?.name ?? '';
    }
    const team = await this.prisma.staffTaskTeam.create({
      data: {
        organizationId: tenant.org.id,
        name: dto.name.trim(),
        department: dto.department?.trim() || '',
        leadUserId: dto.leadUserId ?? null,
        leadName,
        members: dto.leadUserId ? { create: { userId: dto.leadUserId, role: 'lead' } } : undefined,
      },
      include: { members: true },
    });
    return { team };
  }

  async updateTeam(tenant: TenantContext, id: string, dto: UpdateTeamDto) {
    const existing = await this.prisma.staffTaskTeam.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Team not found.');
    const team = await this.prisma.staffTaskTeam.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.department !== undefined && { department: dto.department.trim() }),
      },
      include: { members: true },
    });
    return { team };
  }

  async addTeamMember(tenant: TenantContext, id: string, dto: AddTeamMemberDto) {
    const existing = await this.prisma.staffTaskTeam.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Team not found.');
    await this.resolveOrgMember(tenant.org.id, dto.userId);
    const member = await this.prisma.staffTaskTeamMember.upsert({
      where: { teamId_userId: { teamId: existing.id, userId: dto.userId } },
      update: { role: dto.role ?? 'member' },
      create: { teamId: existing.id, userId: dto.userId, role: dto.role ?? 'member' },
    });
    return { member };
  }

  async removeTeamMember(tenant: TenantContext, id: string, userId: string) {
    const existing = await this.prisma.staffTaskTeam.findFirst({ where: { id, organizationId: tenant.org.id } });
    if (!existing) throw ApiError.notFound('Team not found.');
    await this.prisma.staffTaskTeamMember.deleteMany({ where: { teamId: existing.id, userId } });
    return { removed: true };
  }

  // Settings
  async getSettings(tenant: TenantContext) {
    const settings = await this.ensureSettings(tenant.org.id);
    return { settings };
  }

  async updateSettings(tenant: TenantContext, dto: UpdateStaffTaskSettingsDto) {
    await this.ensureSettings(tenant.org.id);
    const settings = await this.prisma.staffTaskSettings.update({
      where: { organizationId: tenant.org.id },
      data: {
        ...(dto.requireReviewForCompliance !== undefined && { requireReviewForCompliance: dto.requireReviewForCompliance }),
        ...(dto.allowSelfComplete !== undefined && { allowSelfComplete: dto.allowSelfComplete }),
        ...(dto.categories !== undefined && { categories: dto.categories }),
      },
    });
    await this.audit.logTenant(tenant, 'staff_tasks.settings.updated', tenant.org.name);
    return { settings };
  }

  // Reports
  async getOverviewReport(tenant: TenantContext) {
    const { items } = await this.listTasks(tenant, {});
    const today = new Date().toISOString().slice(0, 10);
    const byStatus: Record<string, number> = {};
    const byPriority: Record<string, number> = {};
    const workloadMap = new Map<string, { assigneeName: string; open: number; completed: number }>();

    let overdueCount = 0;
    for (const t of items) {
      byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
      byPriority[t.priority] = (byPriority[t.priority] ?? 0) + 1;
      if (t.dueAt < today && t.status !== 'completed' && t.status !== 'cancelled') overdueCount++;

      const w = workloadMap.get(t.assigneeName) ?? { assigneeName: t.assigneeName, open: 0, completed: 0 };
      if (t.status === 'completed') w.completed++;
      else if (t.status !== 'cancelled') w.open++;
      workloadMap.set(t.assigneeName, w);
    }

    return {
      summary: {
        total: items.length,
        byStatus,
        byPriority,
        overdueCount,
        awaitingReviewCount: byStatus['in_review'] ?? 0,
        workload: Array.from(workloadMap.values()),
      },
    };
  }
}
