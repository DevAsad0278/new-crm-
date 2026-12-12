import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface OverviewStatsResult {
  pendingApprovals: number;
  stats: {
    employees: number;
    openLeads: number;
    publishedCourses: number;
    onSiteVisitors: number;
    openTasks: number;
  };
}

/**
 * Injectable stats provider for `/organizations/:org/overview`.
 */
@Injectable()
export class OverviewStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(organizationId: string): Promise<OverviewStatsResult> {
    const [
      pendingLeaves,
      pendingExpenses,
      pendingTasks,
      employees,
      openLeads,
      publishedCourses,
      onSiteVisitors,
      openTasks,
    ] = await Promise.all([
      this.prisma.hrLeaveRequest.count({ where: { organizationId, status: 'pending' } }),
      this.prisma.financeExpense.count({ where: { organizationId, status: 'pending_approval' } }),
      this.prisma.staffTask.count({ where: { organizationId, status: 'in_review' } }),
      this.prisma.hrEmployee.count({ where: { organizationId } }),
      this.prisma.crmLead.count({ where: { organizationId, stage: { notIn: ['won', 'lost'] } } }),
      this.prisma.lmsCourse.count({ where: { organizationId, status: 'published' } }),
      this.prisma.receptionVisitor.count({ where: { organizationId, status: 'checked_in' } }),
      this.prisma.staffTask.count({ where: { organizationId, status: { notIn: ['completed', 'cancelled'] } } }),
    ]);

    return {
      pendingApprovals: pendingLeaves + pendingExpenses + pendingTasks,
      stats: {
        employees,
        openLeads,
        publishedCourses,
        onSiteVisitors,
        openTasks,
      },
    };
  }
}
