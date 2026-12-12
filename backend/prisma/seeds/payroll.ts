import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

export default async function seedPayroll(prisma: PrismaClient) {
  const salaryStructures = loadSeed<any[]>('salaryStructures');
  const payrollRuns = loadSeed<any[]>('payrollRuns');
  const payslips = loadSeed<any[]>('payslips');
  const deductions = loadSeed<any[]>('deductions');

  for (const s of salaryStructures) {
    const data = {
      organizationId: s.organizationId,
      name: s.name,
      grade: s.grade,
      baseMonthly: s.baseMonthly,
      allowancesMonthly: s.allowancesMonthly ?? 0,
      currency: s.currency ?? 'USD',
      assignedCount: s.assignedCount ?? 0,
    };
    await prisma.payrollSalaryStructure.upsert({ where: { id: s.id }, update: data, create: { id: s.id, ...data } });
  }

  for (const r of payrollRuns) {
    const data = {
      organizationId: r.organizationId,
      periodLabel: r.periodLabel,
      payDate: d(r.payDate) ?? new Date(),
      status: r.status ?? 'draft',
      employeeCount: r.employeeCount ?? 0,
      exceptionsCount: r.exceptionsCount ?? 0,
      grossTotal: r.grossTotal ?? 0,
      deductionsTotal: r.deductionsTotal ?? 0,
      netTotal: r.netTotal ?? 0,
      currency: r.currency ?? 'USD',
      submittedBy: r.submittedBy ?? null,
      approvedBy: r.approvedBy ?? null,
    };
    await prisma.payrollRun.upsert({ where: { id: r.id }, update: data, create: { id: r.id, ...data } });

    const items = Array.isArray(r.items) ? r.items : [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const itemId = `${r.id}_item_${i + 1}`;
      const itemData = {
        runId: r.id,
        employeeId: it.employeeId,
        employeeCode: it.employeeCode,
        employeeName: it.employeeName,
        department: it.department,
        grossPay: it.grossPay,
        deductions: it.deductions,
        netPay: it.netPay,
        exception: it.exception ?? null,
      };
      await prisma.payrollRunItem.upsert({ where: { id: itemId }, update: itemData, create: { id: itemId, ...itemData } });
    }
  }

  for (const p of payslips) {
    const data = {
      organizationId: p.organizationId,
      runId: p.runId,
      employeeId: p.employeeId,
      employeeName: p.employeeName,
      periodLabel: p.periodLabel,
      payDate: d(p.payDate) ?? new Date(),
      grossPay: p.grossPay,
      taxWithheld: p.taxWithheld,
      benefitsDeduction: p.benefitsDeduction,
      netPay: p.netPay,
      currency: p.currency ?? 'USD',
      status: p.status ?? 'pending',
    };
    await prisma.payrollPayslip.upsert({ where: { id: p.id }, update: data, create: { id: p.id, ...data } });
  }

  for (const ded of deductions) {
    const data = {
      organizationId: ded.organizationId,
      name: ded.name,
      category: ded.category,
      calculationBasis: ded.calculationBasis,
      activeEmployees: ded.activeEmployees ?? 0,
      status: ded.status ?? 'active',
    };
    await prisma.payrollDeductionRule.upsert({ where: { id: ded.id }, update: data, create: { id: ded.id, ...data } });
  }
}
