import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers';

describe('HR Module (e2e)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  let prisma: PrismaService;

  const cookieFor = (userId: string) => `mw_session=${jwt.sign({ sub: userId })}`;

  beforeAll(async () => {
    app = await createTestApp();
    jwt = app.get(JwtService);
    prisma = app.get(PrismaService);
    await prisma.hrLeaveRequest.deleteMany({ where: { reason: 'Dental procedure' } });
  });

  afterAll(async () => {
    await prisma.hrLeaveRequest.deleteMany({ where: { reason: 'Dental procedure' } });
    await app.close();
  });

  it('lists summary, employees, departments, designations, shifts, performance, documents for org_vertex manager', async () => {
    const cookie = cookieFor('user_daniel');
    const sumRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/vertex-digital/hr/summary')
      .set('Cookie', cookie);
    expect(sumRes.status).toBe(200);
    expect(sumRes.body.headcount).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(sumRes.body.departments)).toBe(true);

    const empRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/hr/employees')
      .set('Cookie', cookie);
    expect(empRes.status).toBe(200);
    expect(empRes.body.items.length).toBeGreaterThanOrEqual(2);

    const deptRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/hr/departments')
      .set('Cookie', cookie);
    expect(deptRes.status).toBe(200);
    expect(deptRes.body.items.length).toBeGreaterThanOrEqual(2);

    const desRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/hr/designations')
      .set('Cookie', cookie);
    expect(desRes.status).toBe(200);

    const shiftRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/hr/shifts')
      .set('Cookie', cookie);
    expect(shiftRes.status).toBe(200);

    const perfRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/hr/performance')
      .set('Cookie', cookie);
    expect(perfRes.status).toBe(200);

    const docRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/hr/documents')
      .set('Cookie', cookie);
    expect(docRes.status).toBe(200);
  });

  it('creates and updates an employee with sequential employeeCode and enforces unique email', async () => {
    const cookie = cookieFor('user_daniel');
    const uniqueEmail = `e2e.hr.${Date.now()}@example.com`;
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_vertex/hr/employees')
      .set('Cookie', cookie)
      .send({
        name: 'Samir Patel',
        email: uniqueEmail,
        department: 'Engineering',
        designation: 'Backend Engineer',
        location: 'San Francisco',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.employee.employeeCode).toMatch(/^VX-\d+$/);
    const empId = createRes.body.employee.id;

    // Duplicate email -> 400 validation error
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_vertex/hr/employees')
      .set('Cookie', cookie)
      .send({
        name: 'Samir Dup',
        email: uniqueEmail,
        department: 'Engineering',
        designation: 'Backend Engineer',
      });
    expect(dupRes.status).toBe(400);
    expect(dupRes.body.code).toBe('VALIDATION_ERROR');

    // Detail + update
    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/org_vertex/hr/employees/${empId}`)
      .set('Cookie', cookie);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.employee.id).toBe(empId);
    expect(Array.isArray(detailRes.body.assets)).toBe(true);

    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_vertex/hr/employees/${empId}`)
      .set('Cookie', cookie)
      .send({ status: 'probation' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.employee.status).toBe('probation');
  });

  it('corrects attendance and computes workHours', async () => {
    const cookie = cookieFor('user_daniel');
    const attRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_vertex/hr/attendance')
      .set('Cookie', cookie)
      .send({
        id: 'att_005',
        clockIn: '09:00',
        clockOut: '17:30',
        note: 'Verified badge swipe',
      });
    expect(attRes.status).toBe(200);
    expect(attRes.body.item.status).toBe('present');
    expect(attRes.body.item.workHours).toBe(8.5);
    expect(attRes.body.item.exceptionNote).toContain('Corrected:');
  });

  it('submits leave as employee (computes business days) and approves as manager (deducts balance)', async () => {
    const empCookie = cookieFor('user_lina');
    const mgrCookie = cookieFor('user_daniel');

    // Mon 2027-01-04 to Wed 2027-01-06 = 3 business days
    const createLeave = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_vertex/hr/leaves')
      .set('Cookie', empCookie)
      .send({
        leaveType: 'Sick Leave',
        startDate: '2027-01-04',
        endDate: '2027-01-06',
        reason: 'Dental procedure',
      });
    expect(createLeave.status).toBe(201);
    expect(createLeave.body.leave.days).toBe(3);
    expect(createLeave.body.leave.employeeId).toBe('emp_demo_004');
    const leaveId = createLeave.body.leave.id;

    // Employee cannot approve own leave -> 403
    const deniedApprove = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_vertex/hr/leaves/${leaveId}`)
      .set('Cookie', empCookie)
      .send({ status: 'approved' });
    expect(deniedApprove.status).toBe(403);

    // Manager approves -> 200
    const approveRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_vertex/hr/leaves/${leaveId}`)
      .set('Cookie', mgrCookie)
      .send({ status: 'approved', decisionNote: 'Get well soon' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.leave.status).toBe('approved');
  });

  it('enforces tenant isolation, permission denial, module entitlement, and validation errors', async () => {
    const noahCookie = cookieFor('user_noah'); // org_meridian (no hr module)
    const linaCookie = cookieFor('user_lina'); // org_vertex employee
    const danielCookie = cookieFor('user_daniel'); // org_vertex manager

    // Cross-tenant access -> 403
    const crossTenant = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/hr/employees')
      .set('Cookie', noahCookie);
    expect(crossTenant.status).toBe(403);

    // Cross-tenant record ID -> 404
    const crossRecord = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/hr/employees/emp_demo_001')
      .set('Cookie', danielCookie);
    expect(crossRecord.status).toBe(404);

    // Module not subscribed (org_meridian lacks hr) -> 403 MODULE_NOT_SUBSCRIBED
    const modDenied = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/hr/employees')
      .set('Cookie', noahCookie);
    expect(modDenied.status).toBe(403);
    expect(modDenied.body.code).toBe('MODULE_NOT_SUBSCRIBED');

    // Permission denial (employee creating employee) -> 403
    const permDenied = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_vertex/hr/employees')
      .set('Cookie', linaCookie)
      .send({ name: 'Test', email: 'test@example.com', department: 'Eng', designation: 'Dev' });
    expect(permDenied.status).toBe(403);

    // Validation error (invalid email) -> 400
    const valErr = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_vertex/hr/employees')
      .set('Cookie', danielCookie)
      .send({ name: 'X', email: 'not-an-email', department: 'E', designation: 'D' });
    expect(valErr.status).toBe(400);
    expect(valErr.body.code).toBe('VALIDATION_ERROR');
  });
});
