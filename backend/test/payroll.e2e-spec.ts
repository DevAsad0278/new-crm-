import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './helpers';

describe('Payroll Module (e2e)', () => {
  let app: INestApplication;
  let jwt: JwtService;

  const cookieFor = (userId: string) => `mw_session=${jwt.sign({ sub: userId })}`;

  beforeAll(async () => {
    app = await createTestApp();
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists payroll runs, salary structures, deductions, and all payslips for manager', async () => {
    const cookie = cookieFor('user_daniel');

    const runsRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/payroll/runs')
      .set('Cookie', cookie);
    expect(runsRes.status).toBe(200);
    expect(runsRes.body.items.length).toBeGreaterThanOrEqual(1);

    const ssRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/payroll/salary-structures')
      .set('Cookie', cookie);
    expect(ssRes.status).toBe(200);
    expect(ssRes.body.items.length).toBeGreaterThanOrEqual(1);

    const dedRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/payroll/deductions')
      .set('Cookie', cookie);
    expect(dedRes.status).toBe(200);

    const psRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/payroll/payslips')
      .set('Cookie', cookie);
    expect(psRes.status).toBe(200);
    expect(psRes.body.items.length).toBeGreaterThanOrEqual(1);
  });

  it('creates a draft run and enforces valid state transitions through paid', async () => {
    const cookie = cookieFor('user_daniel');

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_vertex/payroll/runs')
      .set('Cookie', cookie)
      .send({ periodLabel: 'January 2027', payDate: '2027-01-31' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.run.status).toBe('draft');
    expect(createRes.body.run.items.length).toBeGreaterThanOrEqual(2);
    const runId = createRes.body.run.id;

    // Invalid transition draft -> paid directly -> 400
    const badTrans = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_vertex/payroll/runs/${runId}`)
      .set('Cookie', cookie)
      .send({ status: 'paid' });
    expect(badTrans.status).toBe(400);
    expect(badTrans.body.code).toBe('VALIDATION_ERROR');

    // draft -> review -> approved -> paid
    const reviewRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_vertex/payroll/runs/${runId}`)
      .set('Cookie', cookie)
      .send({ status: 'review' });
    expect(reviewRes.status).toBe(200);
    expect(reviewRes.body.run.status).toBe('review');

    const approveRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_vertex/payroll/runs/${runId}`)
      .set('Cookie', cookie)
      .send({ status: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.run.status).toBe('approved');
    expect(approveRes.body.run.approvedBy).toBe('Daniel Brooks');

    const paidRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_vertex/payroll/runs/${runId}`)
      .set('Cookie', cookie)
      .send({ status: 'paid' });
    expect(paidRes.status).toBe(200);
    expect(paidRes.body.run.status).toBe('paid');
  });

  it('restricts employee with payroll.payslip.self to own payslips and denies admin endpoints', async () => {
    const linaCookie = cookieFor('user_lina');

    const psRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/payroll/payslips')
      .set('Cookie', linaCookie);
    expect(psRes.status).toBe(200);
    expect(psRes.body.items.every((p: any) => p.employeeId === 'emp_demo_004')).toBe(true);

    const runsDenied = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/payroll/runs')
      .set('Cookie', linaCookie);
    expect(runsDenied.status).toBe(403);
  });

  it('enforces tenant isolation, module entitlement, and cross-org 404', async () => {
    const noahCookie = cookieFor('user_noah'); // org_meridian (no payroll)
    const danielCookie = cookieFor('user_daniel');

    // Module not subscribed -> 403 MODULE_NOT_SUBSCRIBED
    const modDenied = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/payroll/payslips')
      .set('Cookie', noahCookie);
    expect(modDenied.status).toBe(403);
    expect(modDenied.body.code).toBe('MODULE_NOT_SUBSCRIBED');

    // Cross-tenant access -> 403
    const crossTenant = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/payroll/runs')
      .set('Cookie', noahCookie);
    expect(crossTenant.status).toBe(403);

    // Cross-org run id -> 404
    const crossRun = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/payroll/runs/prun_001')
      .set('Cookie', danielCookie);
    expect(crossRun.status).toBe(404);
  });
});
