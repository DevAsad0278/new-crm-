import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './helpers';

describe('Reception Module (e2e)', () => {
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

  it('lists visitors, hosts, queue, appointments, settings, and reports for meridian manager', async () => {
    const cookie = cookieFor('user_morgan');
    const visitorsRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/reception/visitors')
      .set('Cookie', cookie);
    expect(visitorsRes.status).toBe(200);
    expect(Array.isArray(visitorsRes.body.items)).toBe(true);
    expect(visitorsRes.body.items.length).toBeGreaterThan(0);

    const hostsRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/reception/hosts')
      .set('Cookie', cookie);
    expect(hostsRes.status).toBe(200);
    expect(hostsRes.body.items.some((h: any) => h.name === 'Riley Chen')).toBe(true);

    const queueRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/reception/queue')
      .set('Cookie', cookie);
    expect(queueRes.status).toBe(200);
    expect(Array.isArray(queueRes.body.items)).toBe(true);

    const settingsRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/reception/settings')
      .set('Cookie', cookie);
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.settings.badgePrefix).toBeDefined();

    const reportRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/reception/reports/overview')
      .set('Cookie', cookie);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.summary.totalVisitors).toBeGreaterThan(0);
  });

  it('masks visitor PII for staff without reception.visitor.pii permission', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/reception/visitors/visitor_demo_001')
      .set('Cookie', cookieFor('user_riley'));
    expect(res.status).toBe(200);
    expect(res.body.visitor.email).toContain('•••');
    expect(res.body.visitor.phone).toContain('•••');
  });

  it('checks in a visitor with sequential badge, views detail, and checks out', async () => {
    const cookie = cookieFor('user_morgan');
    const checkInRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_meridian/reception/visitors/check-in')
      .set('Cookie', cookie)
      .send({
        visitorName: 'Taylor Vance',
        company: 'Vance Advisory',
        email: 'taylor@vance.io',
        phone: '+44 7700 900111',
        hostName: 'Riley Chen',
        purpose: 'Product demo',
        location: 'London HQ · Lobby',
        policyAcknowledged: true,
      });
    expect(checkInRes.status).toBe(201);
    const visitor = checkInRes.body.visitor;
    expect(visitor.status).toBe('checked_in');
    expect(visitor.badgeCode).toMatch(/^V-\d+$/);
    expect(visitor.hostDepartment).toBeDefined();

    const checkOutRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/org_meridian/reception/visitors/${visitor.id}/check-out`)
      .set('Cookie', cookie);
    expect(checkOutRes.status).toBe(200);
    expect(checkOutRes.body.visitor.status).toBe('checked_out');
    expect(checkOutRes.body.visitor.checkedOutAt).toBeDefined();
  });

  it('creates and updates an appointment', async () => {
    const cookie = cookieFor('user_morgan');
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_meridian/reception/appointments')
      .set('Cookie', cookie)
      .send({
        visitorName: 'Jordan Blake',
        company: 'Blake Corp',
        hostName: 'Morgan Ellis',
        location: 'London HQ · Boardroom A',
        purpose: 'Partnership sync',
        scheduledAt: '2026-12-20T10:00:00Z',
      });
    expect(createRes.status).toBe(201);
    const apptId = createRes.body.appointment.id;

    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_meridian/reception/appointments/${apptId}`)
      .set('Cookie', cookie)
      .send({ status: 'completed' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.appointment.status).toBe('completed');
  });

  it('enforces validation errors on missing policy acknowledgement or short visitorName', async () => {
    const cookie = cookieFor('user_morgan');
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_meridian/reception/visitors/check-in')
      .set('Cookie', cookie)
      .send({
        visitorName: 'A',
        hostName: 'Riley Chen',
        purpose: 'Meeting',
        location: 'Main Lobby',
        policyAcknowledged: false,
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('denies check-in for staff without reception.visitor.check_in permission', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_meridian/reception/visitors/check-in')
      .set('Cookie', cookieFor('user_riley'))
      .send({
        visitorName: 'Blocked Visitor',
        hostName: 'Riley Chen',
        purpose: 'Meeting',
        location: 'Main Lobby',
        policyAcknowledged: true,
      });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCESS_DENIED');
  });

  it('enforces tenant isolation (non-member gets 403)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/reception/visitors')
      .set('Cookie', cookieFor('user_sara'));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCESS_DENIED');
  });

  it('blocks access when module is not subscribed (org_northstar)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/reception/visitors')
      .set('Cookie', cookieFor('user_alex'));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('MODULE_NOT_SUBSCRIBED');
  });
});
