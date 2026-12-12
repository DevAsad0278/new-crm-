import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers';

describe('PlatformModule (e2e)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  let prisma: PrismaService;

  const cookieFor = (userId: string) => `mw_session=${jwt.sign({ sub: userId })}`;

  beforeAll(async () => {
    app = await createTestApp();
    jwt = app.get(JwtService);
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('Rejects non-platform-admin users with 403 ACCESS_DENIED', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/platform/overview')
      .set('Cookie', cookieFor('user_alex'));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCESS_DENIED');
  });

  it('GET /platform/overview returns KPIs, moduleAdoption, recentSignups, and failedInvoices', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/platform/overview')
      .set('Cookie', cookieFor('user_elena'));

    expect(res.status).toBe(200);
    expect(res.body.kpis).toMatchObject({
      totalOrganizations: expect.any(Number),
      activeSubscriptions: expect.any(Number),
      mrr: expect.any(Number),
      arr: expect.any(Number),
      activeUsers: expect.any(Number),
      failedPayments: expect.any(Number),
    });
    expect(Array.isArray(res.body.moduleAdoption)).toBe(true);
    expect(res.body.recentSignups.length).toBeLessThanOrEqual(4);
  });

  it('GET /platform/organizations and /platform/organizations/:id return org details', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/platform/organizations')
      .set('Cookie', cookieFor('user_elena'));
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(4);

    const detailRes = await request(app.getHttpServer())
      .get('/api/v1/platform/organizations/org_northstar')
      .set('Cookie', cookieFor('user_elena'));
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.organization.id).toBe('org_northstar');
    expect(detailRes.body.subscription).toBeDefined();
    expect(Array.isArray(detailRes.body.members)).toBe(true);
    expect(Array.isArray(detailRes.body.invoices)).toBe(true);
  });

  it('PATCH /platform/organizations/:id/status toggles org status and validates input', async () => {
    const invalid = await request(app.getHttpServer())
      .patch('/api/v1/platform/organizations/org_vertex/status')
      .set('Cookie', cookieFor('user_elena'))
      .send({ status: 'bogus' });
    expect(invalid.status).toBe(400);

    const suspend = await request(app.getHttpServer())
      .patch('/api/v1/platform/organizations/org_vertex/status')
      .set('Cookie', cookieFor('user_elena'))
      .send({ status: 'suspended', reason: 'E2E test' });
    expect(suspend.status).toBe(200);
    expect(suspend.body.organization.status).toBe('suspended');

    const restore = await request(app.getHttpServer())
      .patch('/api/v1/platform/organizations/org_vertex/status')
      .set('Cookie', cookieFor('user_elena'))
      .send({ status: 'active' });
    expect(restore.status).toBe(200);
    expect(restore.body.organization.status).toBe('active');
  });

  it('GET/POST/PATCH /platform/plans manages plans with computed activeOrganizationsCount', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/platform/plans')
      .set('Cookie', cookieFor('user_elena'));
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(3);

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/platform/plans')
      .set('Cookie', cookieFor('user_elena'))
      .send({
        name: 'E2E Custom Plan',
        description: 'Temp plan',
        monthlyBasePrice: 199,
        annualBasePrice: 169,
        includedModules: ['hr', 'crm'],
        seatLimit: 40,
        storageLimitGb: 80,
      });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.plan.id;

    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/platform/plans')
      .set('Cookie', cookieFor('user_elena'))
      .send({ id: createdId, visible: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.plan.visible).toBe(false);

    await prisma.plan.delete({ where: { id: createdId } });
  });

  it('GET /platform/users redacts passwordHash and returns memberships', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/platform/users')
      .set('Cookie', cookieFor('user_elena'));
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items[0].passwordHash).toBeUndefined();
    expect(Array.isArray(res.body.items[0].memberships)).toBe(true);
  });

  it('Manual billing: create invoice, mark paid, upsert subscription with past expiresAt -> expired', async () => {
    const invCreate = await request(app.getHttpServer())
      .post('/api/v1/platform/organizations/org_vertex/invoices')
      .set('Cookie', cookieFor('user_elena'))
      .send({ amount: 350, description: 'Manual E2E Invoice' });
    expect(invCreate.status).toBe(201);
    expect(invCreate.body.invoice.invoiceNumber).toMatch(/^SUB-\d{4}-\d{4}$/);
    const invId = invCreate.body.invoice.id;

    const invPaid = await request(app.getHttpServer())
      .patch(`/api/v1/platform/invoices/${invId}`)
      .set('Cookie', cookieFor('user_elena'))
      .send({ status: 'paid' });
    expect(invPaid.status).toBe(200);
    expect(invPaid.body.invoice.status).toBe('paid');

    await prisma.billingInvoice.delete({ where: { id: invId } });

    // Upsert subscription with an expired module
    const beforeSub = await request(app.getHttpServer())
      .get('/api/v1/platform/organizations/org_apex')
      .set('Cookie', cookieFor('user_elena'));
    expect(beforeSub.status).toBe(200);

    const subPut = await request(app.getHttpServer())
      .put('/api/v1/platform/organizations/org_apex/subscription')
      .set('Cookie', cookieFor('user_elena'))
      .send({
        planId: 'plan_starter',
        status: 'active',
        billingInterval: 'monthly',
        currentPeriodEnd: '2027-01-01',
        seatLimit: 25,
        storageLimitGb: 50,
        modules: [
          { module: 'hr', status: 'active' },
          { module: 'crm', status: 'active', expiresAt: '2020-01-01' },
        ],
      });
    expect(subPut.status).toBe(200);
    const crmMod = subPut.body.subscription.modules.find((m: any) => m.module === 'crm');
    expect(crmMod.status).toBe('expired');
  });

  it('Change request queue: tenant submits -> platform admin applies', async () => {
    const reqRes = await request(app.getHttpServer())
      .patch('/api/v1/organizations/org_northstar/subscription')
      .set('Cookie', cookieFor('user_alex'))
      .send({ planId: 'plan_professional', modules: ['lms', 'hr', 'payroll'], billingInterval: 'monthly' });
    expect(reqRes.status).toBe(200);
    const requestId = reqRes.body.request.id;

    const queueRes = await request(app.getHttpServer())
      .get('/api/v1/platform/change-requests')
      .set('Cookie', cookieFor('user_elena'));
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.items.some((r: any) => r.id === requestId && r.status === 'pending')).toBe(true);

    const applyRes = await request(app.getHttpServer())
      .post(`/api/v1/platform/change-requests/${requestId}/apply`)
      .set('Cookie', cookieFor('user_elena'));
    expect(applyRes.status).toBe(201);
    expect(applyRes.body.request.status).toBe('applied');

    await prisma.subscriptionChangeRequest.delete({ where: { id: requestId } });
  });
});
