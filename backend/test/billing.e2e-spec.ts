import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers';

describe('BillingModule (e2e)', () => {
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

  it('GET /organizations/:org/subscription returns SubscriptionDetail for org member', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/subscription')
      .set('Cookie', cookieFor('user_alex'));

    expect(res.status).toBe(200);
    expect(res.body.subscription).toMatchObject({
      organizationId: 'org_northstar',
      planId: 'plan_professional',
      planName: 'Professional',
      billingInterval: 'monthly',
    });
    expect(Array.isArray(res.body.subscription.modules)).toBe(true);
    expect(res.body.subscription.limits).toMatchObject({ seats: expect.any(Number), storageGb: expect.any(Number) });
  });

  it('GET /organizations/:org/subscription resolves org by slug and rejects non-members (403)', async () => {
    const okRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/northstar-learning/subscription')
      .set('Cookie', cookieFor('user_alex'));
    expect(okRes.status).toBe(200);

    const deniedRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/subscription')
      .set('Cookie', cookieFor('user_daniel'));
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.body.code).toBe('ACCESS_DENIED');
  });

  it('POST /subscription/preview calculates annual 15% discount and enforces permission', async () => {
    const denied = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/subscription/preview')
      .set('Cookie', cookieFor('user_maya'))
      .send({ planId: 'plan_enterprise', modules: ['hr', 'lms'], billingInterval: 'annual' });
    expect(denied.status).toBe(403);

    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/subscription/preview')
      .set('Cookie', cookieFor('user_alex'))
      .send({ planId: 'plan_enterprise', modules: ['hr', 'lms'], billingInterval: 'annual' });

    expect(res.status).toBe(201);
    // hr (49) + lms (79) = 128; * 0.85 = 108.8 -> 109
    expect(res.body.preview).toMatchObject({
      currentPlanName: 'Professional',
      proposedPlanName: 'Enterprise',
      billingInterval: 'annual',
      nextInvoiceTotal: 109,
    });
  });

  it('POST /subscription/preview returns 400 on invalid payload', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/subscription/preview')
      .set('Cookie', cookieFor('user_alex'))
      .send({ planId: 'plan_enterprise', modules: ['invalid_mod'], billingInterval: 'annual' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /subscription creates a pending SubscriptionChangeRequest and notification', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/v1/organizations/org_northstar/subscription')
      .set('Cookie', cookieFor('user_alex'))
      .send({ planId: 'plan_enterprise', modules: ['hr', 'lms', 'crm'], billingInterval: 'monthly' });

    expect(res.status).toBe(200);
    expect(res.body.message).toContain('Change request submitted');
    expect(res.body.request).toMatchObject({
      planId: 'plan_enterprise',
      status: 'pending',
      billingInterval: 'monthly',
    });

    // Cleanup created request and notification
    await prisma.subscriptionChangeRequest.delete({ where: { id: res.body.request.id } });
  });

  it('GET /billing lists invoices and enforces workspace.subscription.manage', async () => {
    const denied = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/billing')
      .set('Cookie', cookieFor('user_maya'));
    expect(denied.status).toBe(403);

    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/billing')
      .set('Cookie', cookieFor('user_alex'));
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items[0]).toHaveProperty('invoiceNumber');
  });

  it('Notifications list, mark-read, and read-all work with tenant isolation', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/notifications')
      .set('Cookie', cookieFor('user_alex'));
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBeGreaterThan(0);

    const firstId = listRes.body.items[0].id;
    const crossTenant = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_vertex/notifications/${firstId}`)
      .set('Cookie', cookieFor('user_daniel'));
    expect(crossTenant.status).toBe(404);

    const markOne = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_northstar/notifications/${firstId}`)
      .set('Cookie', cookieFor('user_alex'));
    expect(markOne.status).toBe(200);
    expect(markOne.body.notification.read).toBe(true);

    const markAll = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/notifications/read-all')
      .set('Cookie', cookieFor('user_alex'));
    expect(markAll.status).toBe(201);
    expect(markAll.body.ok).toBe(true);
  });

  it('GET /audit-logs enforces workspace.audit.read and supports filters', async () => {
    const denied = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/audit-logs')
      .set('Cookie', cookieFor('user_maya'));
    expect(denied.status).toBe(403);

    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/audit-logs?limit=5')
      .set('Cookie', cookieFor('user_alex'));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeLessThanOrEqual(5);
  });
});
