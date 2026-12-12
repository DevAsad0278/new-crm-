import { Injectable } from '@nestjs/common';
import { ApiError } from '../common/api-error';
import { AuditService } from '../common/audit.service';
import { TenantContext } from '../common/decorators';
import { dateOnly, num, parseDate, stripNull } from '../common/format';
import { hasPermission } from '../common/permissions';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePayrollRunDto, UpdatePayrollRunStatusDto } from './payroll.dto';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  draft: ['review'],
  review: ['approved'],
  approved: ['processing', 'paid'],
  processing: ['paid'],
  paid: [],
};

@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private serializeRun(r: any) {
    return stripNull({
      id: r.id,
      organizationId: r.organizationId,
      periodLabel: r.periodLabel,
      payDate: dateOnly(r.payDate),
      status: r.status,
      employeeCount: r.employeeCount,
      exceptionsCount: r.exceptionsCount,
      grossTotal: num(r.grossTotal),
      deductionsTotal: num(r.deductionsTotal),
      netTotal: num(r.netTotal),
      currency: r.currency,
      submittedBy: r.submittedBy,
      approvedBy: r.approvedBy,
      items: (r.items ?? []).map((it: any) =>
        stripNull({
          employeeId: it.employeeId,
          employeeCode: it.employeeCode,
          employeeName: it.employeeName,
          department: it.department,
          grossPay: num(it.grossPay),
          deductions: num(it.deductions),
          netPay: num(it.netPay),
          exception: it.exception,
        }),
      ),
    });
  }

  private serializePayslip(p: any) {
    return stripNull({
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
    });
  }

  async listRuns(tenant: TenantContext) {
    const runs = await this.prisma.payrollRun.findMany({
      where: { organizationId: tenant.org.id },
      include: { items: { orderBy: { employeeCode: 'asc' } } },
      orderBy: { payDate: 'desc' },
    });
    return { items: runs.map((r) => this.serializeRun(r)) };
  }

  async createRun(tenant: TenantContext, dto: CreatePayrollRunDto) {
    const payDate = parseDate(dto.payDate);
    if (!payDate) throw ApiError.validation('Invalid pay date.', { payDate: 'Must be a valid date.' });

    const [employees, structures] = await Promise.all([
      this.prisma.hrEmployee.findMany({
        where: { organizationId: tenant.org.id, status: { not: 'offboarding' } },
        orderBy: { employeeCode: 'asc' },
      }),
      this.prisma.payrollSalaryStructure.findMany({
        where: { organizationId: tenant.org.id },
        orderBy: { baseMonthly: 'asc' },
      }),
    ]);

    const defaultStruct = structures[0];
    const defaultGross = defaultStruct ? num(defaultStruct.baseMonthly) + num(defaultStruct.allowancesMonthly) : 6000;
    const currency = dto.currency || defaultStruct?.currency || tenant.org.currency || 'USD';

    const lineItems = employees.map((emp) => {
      const grossPay = Math.round(defaultGross);
      const deductions = Math.round(grossPay * 0.22);
      const netPay = grossPay - deductions;
      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        employeeName: emp.name,
        department: emp.department,
        grossPay,
        deductions,
        netPay,
      };
    });

    const grossTotal = lineItems.reduce((acc, i) => acc + i.grossPay, 0);
    const deductionsTotal = lineItems.reduce((acc, i) => acc + i.deductions, 0);
    const netTotal = lineItems.reduce((acc, i) => acc + i.netPay, 0);

    const run = await this.prisma.payrollRun.create({
      data: {
        organizationId: tenant.org.id,
        periodLabel: dto.periodLabel.trim(),
        payDate,
        status: 'draft',
        employeeCount: lineItems.length,
        exceptionsCount: 0,
        grossTotal,
        deductionsTotal,
        netTotal,
        currency,
        submittedBy: tenant.user.name,
        items: { create: lineItems },
      },
      include: { items: true },
    });

    await this.audit.logTenant(tenant, 'payroll.run.created', run.periodLabel, { runId: run.id });
    return { run: this.serializeRun(run) };
  }

  async getRun(tenant: TenantContext, id: string) {
    const run = await this.prisma.payrollRun.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: { items: { orderBy: { employeeCode: 'asc' } } },
    });
    if (!run) throw ApiError.notFound('Payroll run not found.');
    return { run: this.serializeRun(run) };
  }

  async updateRunStatus(tenant: TenantContext, id: string, dto: UpdatePayrollRunStatusDto) {
    const run = await this.prisma.payrollRun.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: { items: true },
    });
    if (!run) throw ApiError.notFound('Payroll run not found.');

    if ((dto.status === 'approved' || dto.status === 'paid') && !hasPermission(tenant.membership.permissions, 'payroll.run.approve')) {
      throw ApiError.denied('Payroll approval permission required.');
    }

    const allowed = ALLOWED_TRANSITIONS[run.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw ApiError.validation(`Cannot transition payroll run from ${run.status} to ${dto.status}.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.payrollRun.update({
        where: { id: run.id },
        data: {
          status: dto.status,
          ...(dto.status === 'review' ? { submittedBy: tenant.user.name } : {}),
          ...(dto.status === 'approved' || dto.status === 'paid' ? { approvedBy: tenant.user.name } : {}),
        },
        include: { items: { orderBy: { employeeCode: 'asc' } } },
      });

      if (dto.status === 'paid') {
        await tx.payrollPayslip.updateMany({
          where: { runId: run.id, organizationId: tenant.org.id },
          data: { status: 'released' },
        });
        const existingPayslips = await tx.payrollPayslip.findMany({
          where: { runId: run.id, organizationId: tenant.org.id },
          select: { employeeId: true },
        });
        const existingEmpIds = new Set(existingPayslips.map((p) => p.employeeId));
        for (const it of run.items) {
          if (!existingEmpIds.has(it.employeeId)) {
            const taxWithheld = Math.round(num(it.deductions) * 0.78);
            const benefitsDeduction = Math.max(0, num(it.deductions) - taxWithheld);
            await tx.payrollPayslip.create({
              data: {
                organizationId: tenant.org.id,
                runId: run.id,
                employeeId: it.employeeId,
                employeeName: it.employeeName,
                periodLabel: run.periodLabel,
                payDate: run.payDate,
                grossPay: num(it.grossPay),
                taxWithheld,
                benefitsDeduction,
                netPay: num(it.netPay),
                currency: run.currency,
                status: 'released',
              },
            });
          }
        }
      }

      return saved;
    });

    await this.audit.logTenant(tenant, `payroll.run.${dto.status}`, updated.periodLabel, { runId: updated.id });
    return { run: this.serializeRun(updated) };
  }

  async listSalaryStructures(tenant: TenantContext) {
    const items = await this.prisma.payrollSalaryStructure.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { grade: 'asc' },
    });
    return {
      items: items.map((s) => ({
        id: s.id,
        organizationId: s.organizationId,
        name: s.name,
        grade: s.grade,
        baseMonthly: num(s.baseMonthly),
        allowancesMonthly: num(s.allowancesMonthly),
        currency: s.currency,
        assignedCount: s.assignedCount,
      })),
    };
  }

  async listPayslips(tenant: TenantContext) {
    const isAdmin = hasPermission(tenant.membership.permissions, 'payroll.read');
    const where: any = { organizationId: tenant.org.id };
    if (!isAdmin) {
      const selfEmp = await this.prisma.hrEmployee.findFirst({
        where: { organizationId: tenant.org.id, email: tenant.user.email.toLowerCase() },
      });
      where.employeeId = selfEmp ? selfEmp.id : '__none__';
    }
    const items = await this.prisma.payrollPayslip.findMany({
      where,
      orderBy: { payDate: 'desc' },
    });
    return { items: items.map((p) => this.serializePayslip(p)) };
  }

  async listDeductions(tenant: TenantContext) {
    const items = await this.prisma.payrollDeductionRule.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { name: 'asc' },
    });
    return {
      items: items.map((d) => ({
        id: d.id,
        organizationId: d.organizationId,
        name: d.name,
        category: d.category,
        calculationBasis: d.calculationBasis,
        activeEmployees: d.activeEmployees,
        status: d.status,
      })),
    };
  }
}
