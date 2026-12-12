import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

export default async function seedHr(prisma: PrismaClient) {
  const departments = loadSeed<any[]>('departments');
  const designations = loadSeed<any[]>('designations');
  const employees = loadSeed<any[]>('employees');
  const attendance = loadSeed<any[]>('attendance');
  const leaveBalances = loadSeed<any[]>('leaveBalances');
  const leaveRequests = loadSeed<any[]>('leaveRequests');
  const shifts = loadSeed<any[]>('shifts');
  const performance = loadSeed<any[]>('performance');
  const hrDocuments = loadSeed<any[]>('hrDocuments');

  for (const dep of departments) {
    const data = {
      organizationId: dep.organizationId,
      name: dep.name,
      code: dep.code,
      headName: dep.headName ?? '',
      memberCount: dep.memberCount ?? 0,
      location: dep.location ?? '',
    };
    await prisma.hrDepartment.upsert({ where: { id: dep.id }, update: data, create: { id: dep.id, ...data } });
  }

  for (const des of designations) {
    const data = {
      organizationId: des.organizationId,
      title: des.title,
      department: des.department,
      level: des.level ?? '',
      activeCount: des.activeCount ?? 0,
    };
    await prisma.hrDesignation.upsert({ where: { id: des.id }, update: data, create: { id: des.id, ...data } });
  }

  for (const emp of employees) {
    const data = {
      organizationId: emp.organizationId,
      employeeCode: emp.employeeCode,
      name: emp.name,
      email: emp.email.toLowerCase(),
      phone: emp.phone ?? '',
      personalEmail: emp.personalEmail ?? null,
      nationalIdMasked: emp.nationalIdMasked ?? null,
      emergencyContact: emp.emergencyContact ?? null,
      address: emp.address ?? null,
      department: emp.department,
      departmentId: emp.departmentId,
      designation: emp.designation,
      employmentType: emp.employmentType ?? 'full_time',
      location: emp.location ?? '',
      status: emp.status ?? 'active',
      joinedAt: d(emp.joinedAt) ?? new Date(),
      managerName: emp.managerName ?? '',
      workSchedule: emp.workSchedule ?? null,
    };
    await prisma.hrEmployee.upsert({ where: { id: emp.id }, update: data, create: { id: emp.id, ...data } });
  }

  for (const att of attendance) {
    const data = {
      organizationId: att.organizationId,
      employeeId: att.employeeId,
      employeeName: att.employeeName,
      department: att.department,
      date: d(att.date) ?? new Date(),
      clockIn: att.clockIn ?? null,
      clockOut: att.clockOut ?? null,
      timezone: att.timezone ?? 'UTC',
      status: att.status ?? 'present',
      workHours: att.workHours ?? 0,
      exceptionNote: att.exceptionNote ?? null,
    };
    await prisma.hrAttendance.upsert({ where: { id: att.id }, update: data, create: { id: att.id, ...data } });
  }

  // Seed default leave balances per HR-enabled org
  for (const orgId of ['org_northstar', 'org_vertex']) {
    for (let i = 0; i < leaveBalances.length; i++) {
      const lb = leaveBalances[i];
      const id = `lb_${orgId}_${i + 1}`;
      const data = {
        organizationId: orgId,
        employeeId: null,
        type: lb.type,
        used: lb.used,
        total: lb.total,
        remaining: lb.remaining,
      };
      await prisma.hrLeaveBalance.upsert({ where: { id }, update: data, create: { id, ...data } });
    }
  }

  for (const lv of leaveRequests) {
    const data = {
      organizationId: lv.organizationId,
      employeeId: lv.employeeId,
      employeeName: lv.employeeName,
      department: lv.department,
      leaveType: lv.leaveType,
      startDate: d(lv.startDate) ?? new Date(),
      endDate: d(lv.endDate) ?? new Date(),
      days: lv.days,
      reason: lv.reason,
      status: lv.status ?? 'pending',
      decisionNote: lv.decisionNote ?? null,
      submittedAt: d(lv.submittedAt) ?? new Date(),
    };
    await prisma.hrLeaveRequest.upsert({ where: { id: lv.id }, update: data, create: { id: lv.id, ...data } });
  }

  for (const sh of shifts) {
    const data = {
      organizationId: sh.organizationId,
      name: sh.name,
      timeRange: sh.timeRange,
      timezone: sh.timezone,
      assignedEmployees: sh.assignedEmployees ?? 0,
      days: sh.days,
    };
    await prisma.hrShift.upsert({ where: { id: sh.id }, update: data, create: { id: sh.id, ...data } });
  }

  for (const pf of performance) {
    const data = {
      organizationId: pf.organizationId,
      employeeName: pf.employeeName,
      department: pf.department,
      cycle: pf.cycle,
      reviewerName: pf.reviewerName,
      rating: pf.rating,
      status: pf.status ?? 'self_assessment',
      updatedAt: d(pf.updatedAt) ?? new Date(),
    };
    await prisma.hrPerformanceReview.upsert({ where: { id: pf.id }, update: data, create: { id: pf.id, ...data } });
  }

  for (const doc of hrDocuments) {
    const data = {
      organizationId: doc.organizationId,
      employeeId: doc.employeeId,
      employeeName: doc.employeeName,
      title: doc.title,
      category: doc.category,
      uploadedAt: d(doc.uploadedAt) ?? new Date(),
      fileSize: doc.fileSize ?? '0 KB',
      status: doc.status ?? 'verified',
    };
    await prisma.hrDocument.upsert({ where: { id: doc.id }, update: data, create: { id: doc.id, ...data } });
  }
}
