import { Injectable } from '@nestjs/common';
import { ApiError } from '../common/api-error';
import { AuditService } from '../common/audit.service';
import { TenantContext } from '../common/decorators';
import { dateOnly, iso, num, parseDate, stripNull } from '../common/format';
import { hasPermission } from '../common/permissions';
import { PrismaService } from '../prisma/prisma.service';
import {
  CorrectAttendanceDto,
  CreateEmployeeDto,
  CreateLeaveRequestDto,
  UpdateEmployeeDto,
  UpdateLeaveStatusDto,
} from './hr.dto';

function maskPhone(phone: string): string {
  if (!phone) return '';
  return phone.replace(/\d(?=\d{2})/g, '*');
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local[0]}***@${domain}`;
}

function computeBusinessDaysInclusive(start: Date, end: Date): number {
  const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  let days = 0;
  while (cur <= last) {
    const day = cur.getUTCDay();
    if (day !== 0 && day !== 6) days++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

function computeWorkHours(clockIn: string, clockOut: string): number {
  const parseMinutes = (hhmm: string): number | null => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  };
  const inMin = parseMinutes(clockIn);
  const outMin = parseMinutes(clockOut);
  if (inMin === null || outMin === null || outMin <= inMin) return 8;
  return Math.round(((outMin - inMin) / 60) * 10) / 10;
}

@Injectable()
export class HrService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private serializeEmployee(emp: any, canViewPii: boolean) {
    return stripNull({
      id: emp.id,
      organizationId: emp.organizationId,
      employeeCode: emp.employeeCode,
      name: emp.name,
      email: emp.email,
      phone: canViewPii ? emp.phone : maskPhone(emp.phone),
      personalEmail: canViewPii ? emp.personalEmail : emp.personalEmail ? maskEmail(emp.personalEmail) : undefined,
      nationalIdMasked: canViewPii ? emp.nationalIdMasked : undefined,
      emergencyContact: canViewPii ? emp.emergencyContact : undefined,
      address: canViewPii ? emp.address : undefined,
      department: emp.department,
      departmentId: emp.departmentId,
      designation: emp.designation,
      employmentType: emp.employmentType,
      location: emp.location,
      status: emp.status,
      joinedAt: dateOnly(emp.joinedAt),
      managerName: emp.managerName,
      workSchedule: emp.workSchedule,
    });
  }

  private serializeAttendance(a: any) {
    return stripNull({
      id: a.id,
      organizationId: a.organizationId,
      employeeId: a.employeeId,
      employeeName: a.employeeName,
      department: a.department,
      date: dateOnly(a.date),
      clockIn: a.clockIn ?? null,
      clockOut: a.clockOut ?? null,
      timezone: a.timezone,
      status: a.status,
      workHours: num(a.workHours),
      exceptionNote: a.exceptionNote,
    });
  }

  private serializeLeave(l: any) {
    return stripNull({
      id: l.id,
      organizationId: l.organizationId,
      employeeId: l.employeeId,
      employeeName: l.employeeName,
      department: l.department,
      leaveType: l.leaveType,
      startDate: dateOnly(l.startDate),
      endDate: dateOnly(l.endDate),
      days: l.days,
      reason: l.reason,
      status: l.status,
      decisionNote: l.decisionNote,
      submittedAt: iso(l.submittedAt),
    });
  }

  private serializeDocument(d: any) {
    return stripNull({
      id: d.id,
      organizationId: d.organizationId,
      employeeId: d.employeeId,
      employeeName: d.employeeName,
      title: d.title,
      category: d.category,
      uploadedAt: dateOnly(d.uploadedAt),
      fileSize: d.fileSize,
      status: d.status,
    });
  }

  private async findSelfEmployee(tenant: TenantContext) {
    return this.prisma.hrEmployee.findFirst({
      where: { organizationId: tenant.org.id, email: tenant.user.email.toLowerCase() },
    });
  }

  async getSummary(tenant: TenantContext) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'hr.employee.pii');
    const [emps, att, leaves, departments] = await Promise.all([
      this.prisma.hrEmployee.findMany({ where: { organizationId: tenant.org.id }, orderBy: { createdAt: 'desc' } }),
      this.prisma.hrAttendance.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.hrLeaveRequest.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.hrDepartment.findMany({ where: { organizationId: tenant.org.id }, orderBy: { name: 'asc' } }),
    ]);

    return {
      headcount: emps.length,
      activeCount: emps.filter((e) => e.status === 'active').length,
      onLeaveCount: emps.filter((e) => e.status === 'on_leave').length,
      pendingLeaves: leaves.filter((l) => l.status === 'pending').length,
      attendancePresent: att.filter((a) => a.status === 'present' || a.status === 'remote').length,
      departments: departments.map((d) => ({
        id: d.id,
        organizationId: d.organizationId,
        name: d.name,
        code: d.code,
        headName: d.headName,
        memberCount: d.memberCount,
        location: d.location,
      })),
      recentEmployees: emps.slice(0, 5).map((e) => this.serializeEmployee(e, canViewPii)),
    };
  }

  async listEmployees(tenant: TenantContext) {
    const canViewPii = hasPermission(tenant.membership.permissions, 'hr.employee.pii');
    const rows = await this.prisma.hrEmployee.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: [{ createdAt: 'desc' }, { employeeCode: 'asc' }],
    });
    return { items: rows.map((e) => this.serializeEmployee(e, canViewPii)) };
  }

  async createEmployee(tenant: TenantContext, dto: CreateEmployeeDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.hrEmployee.findUnique({
      where: { organizationId_email: { organizationId: tenant.org.id, email } },
    });
    if (existing) {
      throw ApiError.validation('An employee with this work email already exists.', {
        email: 'Work email must be unique within the organization.',
      });
    }

    let prefix = (tenant.org.logoText || tenant.org.slug.slice(0, 2) || 'EM').toUpperCase();
    const orgEmployees = await this.prisma.hrEmployee.findMany({
      where: { organizationId: tenant.org.id },
      select: { employeeCode: true },
    });
    let maxNum = 1000;
    for (const e of orgEmployees) {
      const m = /^([A-Za-z]+)-(\d+)$/.exec(e.employeeCode);
      if (m) {
        prefix = m[1].toUpperCase();
        maxNum = Math.max(maxNum, Number(m[2]));
      }
    }
    const employeeCode = `${prefix}-${maxNum + 1}`;

    const dept = await this.prisma.hrDepartment.findFirst({
      where: { organizationId: tenant.org.id, name: { equals: dto.department.trim(), mode: 'insensitive' } },
    });

    const emp = await this.prisma.hrEmployee.create({
      data: {
        organizationId: tenant.org.id,
        employeeCode,
        name: dto.name.trim(),
        email,
        phone: dto.phone?.trim() ?? '',
        department: dept ? dept.name : dto.department.trim(),
        departmentId: dept ? dept.id : 'dept_gen',
        designation: dto.designation.trim(),
        employmentType: dto.employmentType ?? 'full_time',
        location: dto.location?.trim() || tenant.org.country,
        status: 'active',
        joinedAt: new Date(),
        managerName: tenant.user.name,
        workSchedule: dto.workSchedule ?? null,
      },
    });

    if (dept) {
      await this.prisma.hrDepartment.update({
        where: { id: dept.id },
        data: { memberCount: { increment: 1 } },
      });
    }

    await this.audit.logTenant(tenant, 'hr.employee.created', emp.email, { employeeId: emp.id });
    const canViewPii = hasPermission(tenant.membership.permissions, 'hr.employee.pii');
    return { employee: this.serializeEmployee(emp, canViewPii) };
  }

  async getEmployeeDetail(tenant: TenantContext, id: string) {
    const emp = await this.prisma.hrEmployee.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!emp) throw ApiError.notFound('Employee record not found.');

    const canViewPii = hasPermission(tenant.membership.permissions, 'hr.employee.pii');
    const canReadPayroll = hasPermission(tenant.membership.permissions, 'payroll.read');
    const isSelfPayroll =
      hasPermission(tenant.membership.permissions, 'payroll.payslip.self') &&
      emp.email.toLowerCase() === tenant.user.email.toLowerCase();

    const [attendance, leaves, documents, payslips, assets] = await Promise.all([
      this.prisma.hrAttendance.findMany({
        where: { employeeId: emp.id, organizationId: tenant.org.id },
        orderBy: { date: 'desc' },
      }),
      this.prisma.hrLeaveRequest.findMany({
        where: { employeeId: emp.id, organizationId: tenant.org.id },
        orderBy: { submittedAt: 'desc' },
      }),
      this.prisma.hrDocument.findMany({
        where: { employeeId: emp.id, organizationId: tenant.org.id },
        orderBy: { uploadedAt: 'desc' },
      }),
      canReadPayroll || isSelfPayroll
        ? this.prisma.payrollPayslip.findMany({
            where: { employeeId: emp.id, organizationId: tenant.org.id },
            orderBy: { payDate: 'desc' },
          })
        : Promise.resolve([]),
      this.prisma.equipmentAsset.findMany({
        where: {
          organizationId: tenant.org.id,
          OR: [{ assigneeId: emp.id }, { assigneeName: emp.name }],
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      employee: this.serializeEmployee(emp, canViewPii),
      attendance: attendance.map((a) => this.serializeAttendance(a)),
      leaves: leaves.map((l) => this.serializeLeave(l)),
      documents: documents.map((d) => this.serializeDocument(d)),
      assets: assets.map((a) =>
        stripNull({
          id: a.id,
          organizationId: a.organizationId,
          assetTag: a.assetTag,
          name: a.name,
          category: a.category,
          serialNumber: a.serialNumber,
          location: a.location,
          purchaseDate: dateOnly(a.purchaseDate),
          purchaseValue: num(a.purchaseValue),
          currency: a.currency,
          warrantyEndDate: dateOnly(a.warrantyEndDate),
          status: a.status,
          assigneeId: a.assigneeId,
          assigneeName: a.assigneeName,
          handoverConfirmed: a.handoverConfirmed,
          returnDueAt: dateOnly(a.returnDueAt),
        }),
      ),
      payslips: payslips.map((p) =>
        stripNull({
          id: p.id,
          organizationId: p.organizationId,
          runId: p.runId,
          employeeId: p.employeeId,
          employeeName: p.employeeName,
          periodLabel: p.periodLabel,
          payDate: dateOnly(p.payDate),
          grossPay: num(p.grossPay),
          taxWithheld: num(p.taxWithheld),
          benefitsDeduction: num(p.benefitsDeduction),
          netPay: num(p.netPay),
          currency: p.currency,
          status: p.status,
        }),
      ),
    };
  }

  async updateEmployee(tenant: TenantContext, id: string, dto: UpdateEmployeeDto) {
    const existing = await this.prisma.hrEmployee.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Employee record not found.');

    const updated = await this.prisma.hrEmployee.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.department !== undefined ? { department: dto.department.trim() } : {}),
        ...(dto.designation !== undefined ? { designation: dto.designation.trim() } : {}),
        ...(dto.employmentType !== undefined ? { employmentType: dto.employmentType } : {}),
        ...(dto.location !== undefined ? { location: dto.location.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.managerName !== undefined ? { managerName: dto.managerName.trim() } : {}),
        ...(dto.workSchedule !== undefined ? { workSchedule: dto.workSchedule } : {}),
      },
    });

    await this.audit.logTenant(tenant, 'hr.employee.updated', updated.email, { employeeId: updated.id });
    const canViewPii = hasPermission(tenant.membership.permissions, 'hr.employee.pii');
    return { employee: this.serializeEmployee(updated, canViewPii) };
  }

  async listDepartments(tenant: TenantContext) {
    const items = await this.prisma.hrDepartment.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { name: 'asc' },
    });
    return {
      items: items.map((d) => ({
        id: d.id,
        organizationId: d.organizationId,
        name: d.name,
        code: d.code,
        headName: d.headName,
        memberCount: d.memberCount,
        location: d.location,
      })),
    };
  }

  async listDesignations(tenant: TenantContext) {
    const items = await this.prisma.hrDesignation.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { title: 'asc' },
    });
    return {
      items: items.map((d) => ({
        id: d.id,
        organizationId: d.organizationId,
        title: d.title,
        department: d.department,
        level: d.level,
        activeCount: d.activeCount,
      })),
    };
  }

  async listAttendance(tenant: TenantContext) {
    const where: any = { organizationId: tenant.org.id };
    if (tenant.membership.hrRole === 'employee') {
      const selfEmp = await this.findSelfEmployee(tenant);
      where.employeeId = selfEmp ? selfEmp.id : '__none__';
    }
    const items = await this.prisma.hrAttendance.findMany({
      where,
      orderBy: { date: 'desc' },
    });
    return { items: items.map((a) => this.serializeAttendance(a)) };
  }

  async correctAttendance(tenant: TenantContext, dto: CorrectAttendanceDto) {
    const rec = await this.prisma.hrAttendance.findFirst({
      where: { id: dto.id, organizationId: tenant.org.id },
    });
    if (!rec) throw ApiError.notFound('Attendance record not found.');

    const workHours = computeWorkHours(dto.clockIn, dto.clockOut);
    const updated = await this.prisma.hrAttendance.update({
      where: { id: rec.id },
      data: {
        clockIn: dto.clockIn.trim(),
        clockOut: dto.clockOut.trim(),
        workHours,
        status: 'present',
        exceptionNote: `Corrected: ${dto.note.trim()}`,
      },
    });

    await this.audit.logTenant(tenant, 'hr.attendance.corrected', updated.employeeName, { attendanceId: updated.id });
    return { item: this.serializeAttendance(updated) };
  }

  private async getBalancesForOrgOrEmployee(organizationId: string, employeeId?: string) {
    if (employeeId) {
      const empBalances = await this.prisma.hrLeaveBalance.findMany({
        where: { organizationId, employeeId },
        orderBy: { type: 'asc' },
      });
      if (empBalances.length > 0) return empBalances;
    }
    return this.prisma.hrLeaveBalance.findMany({
      where: { organizationId, employeeId: null },
      orderBy: { type: 'asc' },
    });
  }

  async listLeaves(tenant: TenantContext) {
    const selfEmp = await this.findSelfEmployee(tenant);
    const where: any = { organizationId: tenant.org.id };
    if (tenant.membership.hrRole === 'employee') {
      where.employeeId = selfEmp ? selfEmp.id : '__none__';
    }

    const [balances, items] = await Promise.all([
      this.getBalancesForOrgOrEmployee(tenant.org.id, selfEmp?.id),
      this.prisma.hrLeaveRequest.findMany({ where, orderBy: { submittedAt: 'desc' } }),
    ]);

    return {
      balances: balances.map((b) => ({
        type: b.type,
        used: b.used,
        total: b.total,
        remaining: b.remaining,
      })),
      items: items.map((l) => this.serializeLeave(l)),
    };
  }

  async createLeaveRequest(tenant: TenantContext, dto: CreateLeaveRequestDto) {
    const emp = await this.findSelfEmployee(tenant);
    if (!emp) {
      throw ApiError.validation('No employee profile is linked to your email in this organization.');
    }

    const start = parseDate(dto.startDate);
    const end = parseDate(dto.endDate);
    if (!start || !end || start > end) {
      throw ApiError.validation('End date must be on or after the start date.', {
        endDate: 'End date must be on or after start date.',
      });
    }

    const days = computeBusinessDaysInclusive(start, end);
    if (days <= 0) {
      throw ApiError.validation('Leave request must span at least one business day (Mon–Fri).', {
        startDate: 'Selected dates contain no business days.',
      });
    }

    const overlapping = await this.prisma.hrLeaveRequest.findFirst({
      where: {
        organizationId: tenant.org.id,
        employeeId: emp.id,
        status: { in: ['pending', 'approved'] },
        startDate: { lte: end },
        endDate: { gte: start },
      },
    });
    if (overlapping) {
      throw ApiError.validation('You already have a pending or approved leave request overlapping these dates.');
    }

    const balances = await this.getBalancesForOrgOrEmployee(tenant.org.id, emp.id);
    const matchingBalance = balances.find((b) => b.type === dto.leaveType);
    if (matchingBalance && matchingBalance.remaining < days) {
      throw ApiError.validation(
        `Insufficient ${dto.leaveType} balance (${matchingBalance.remaining} days remaining, ${days} requested).`,
      );
    }

    const leave = await this.prisma.hrLeaveRequest.create({
      data: {
        organizationId: tenant.org.id,
        employeeId: emp.id,
        employeeName: emp.name,
        department: emp.department,
        leaveType: dto.leaveType,
        startDate: start,
        endDate: end,
        days,
        reason: dto.reason.trim(),
        status: 'pending',
        submittedAt: new Date(),
      },
    });

    await this.audit.logTenant(tenant, 'hr.leave.submitted', leave.leaveType, { leaveId: leave.id, days });
    return { leave: this.serializeLeave(leave) };
  }

  async updateLeaveStatus(tenant: TenantContext, id: string, dto: UpdateLeaveStatusDto) {
    const lv = await this.prisma.hrLeaveRequest.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!lv) throw ApiError.notFound('Leave request not found.');
    if (lv.status !== 'pending') {
      throw ApiError.validation(`Cannot transition leave request from ${lv.status} to ${dto.status}.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.hrLeaveRequest.update({
        where: { id: lv.id },
        data: {
          status: dto.status,
          ...(dto.decisionNote !== undefined ? { decisionNote: dto.decisionNote.trim() } : {}),
        },
      });

      if (dto.status === 'approved') {
        let empBalances = await tx.hrLeaveBalance.findMany({
          where: { organizationId: tenant.org.id, employeeId: lv.employeeId },
        });
        if (empBalances.length === 0) {
          const defaults = await tx.hrLeaveBalance.findMany({
            where: { organizationId: tenant.org.id, employeeId: null },
          });
          for (const d of defaults) {
            const created = await tx.hrLeaveBalance.create({
              data: {
                organizationId: tenant.org.id,
                employeeId: lv.employeeId,
                type: d.type,
                used: d.used,
                total: d.total,
                remaining: d.remaining,
              },
            });
            empBalances.push(created);
          }
        }
        const target = empBalances.find((b) => b.type === lv.leaveType);
        if (target) {
          await tx.hrLeaveBalance.update({
            where: { id: target.id },
            data: {
              used: target.used + lv.days,
              remaining: Math.max(0, target.remaining - lv.days),
            },
          });
        }
      }
      return saved;
    });

    await this.audit.logTenant(tenant, `hr.leave.${dto.status}`, updated.employeeName, { leaveId: updated.id });
    return { leave: this.serializeLeave(updated) };
  }

  async listShifts(tenant: TenantContext) {
    const items = await this.prisma.hrShift.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { name: 'asc' },
    });
    return {
      items: items.map((s) => ({
        id: s.id,
        organizationId: s.organizationId,
        name: s.name,
        timeRange: s.timeRange,
        timezone: s.timezone,
        assignedEmployees: s.assignedEmployees,
        days: s.days,
      })),
    };
  }

  async listPerformance(tenant: TenantContext) {
    const where: any = { organizationId: tenant.org.id };
    if (tenant.membership.hrRole === 'employee') {
      const selfEmp = await this.findSelfEmployee(tenant);
      where.employeeName = selfEmp ? selfEmp.name : tenant.user.name;
    }
    const items = await this.prisma.hrPerformanceReview.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
    });
    return {
      items: items.map((p) => ({
        id: p.id,
        organizationId: p.organizationId,
        employeeName: p.employeeName,
        department: p.department,
        cycle: p.cycle,
        reviewerName: p.reviewerName,
        rating: p.rating,
        status: p.status,
        updatedAt: dateOnly(p.updatedAt),
      })),
    };
  }

  async listDocuments(tenant: TenantContext) {
    const where: any = { organizationId: tenant.org.id };
    if (tenant.membership.hrRole === 'employee') {
      const selfEmp = await this.findSelfEmployee(tenant);
      where.employeeId = selfEmp ? selfEmp.id : '__none__';
    }
    const items = await this.prisma.hrDocument.findMany({
      where,
      orderBy: { uploadedAt: 'desc' },
    });
    return { items: items.map((d) => this.serializeDocument(d)) };
  }
}
