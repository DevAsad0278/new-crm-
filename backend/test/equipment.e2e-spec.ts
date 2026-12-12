import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './helpers';

describe('Equipment module (e2e)', () => {
  let app: INestApplication;
  let jwt: JwtService;

  const cookieFor = async (userId: string) => {
    const token = await jwt.signAsync({ sub: userId });
    return `mw_session=${token}`;
  };

  beforeAll(async () => {
    app = await createTestApp();
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists categories, assets, assignments, returns, maintenance, and reports for org_vertex', async () => {
    const cookie = await cookieFor('user_alex');
    const server = app.getHttpServer();

    const catRes = await request(server).get('/api/v1/organizations/vertex-digital/equipment/categories').set('Cookie', cookie);
    expect(catRes.status).toBe(200);
    expect(catRes.body.items.length).toBeGreaterThanOrEqual(4);

    const assetsRes = await request(server).get('/api/v1/organizations/org_vertex/equipment/assets').set('Cookie', cookie);
    expect(assetsRes.status).toBe(200);
    expect(assetsRes.body.items.length).toBeGreaterThanOrEqual(4);
    expect(assetsRes.body.items[0].purchaseValue).toBeDefined();

    const detailRes = await request(server).get('/api/v1/organizations/org_vertex/equipment/assets/ast_001').set('Cookie', cookie);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.asset.id).toBe('ast_001');
    expect(Array.isArray(detailRes.body.maintenance)).toBe(true);
    expect(Array.isArray(detailRes.body.assignments)).toBe(true);
    expect(detailRes.body.assignments.length).toBeGreaterThanOrEqual(1);

    const repRes = await request(server).get('/api/v1/organizations/org_vertex/equipment/reports').set('Cookie', cookie);
    expect(repRes.status).toBe(200);
    expect(repRes.body.totalAssets).toBeGreaterThanOrEqual(4);
  });

  it('creates an asset with auto-generated tag, assigns, returns, schedules & completes maintenance, and retires', async () => {
    const cookie = await cookieFor('user_alex');
    const server = app.getHttpServer();

    // Create with auto-generated tag
    const createRes = await request(server)
      .post('/api/v1/organizations/org_vertex/equipment/assets')
      .set('Cookie', cookie)
      .send({ name: 'MacBook Pro 14 M4 Test', category: 'Laptop', location: 'SF Lab' });
    expect(createRes.status).toBe(201);
    const assetId = createRes.body.asset.id;
    expect(createRes.body.asset.assetTag).toMatch(/^VE-AST-/);
    expect(createRes.body.asset.status).toBe('available');

    // Assign
    const assignRes = await request(server)
      .patch(`/api/v1/organizations/org_vertex/equipment/assets/${assetId}`)
      .set('Cookie', cookie)
      .send({ status: 'assigned', assigneeName: 'Lina Ahmed', handoverConfirmed: true });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.asset.status).toBe('assigned');
    expect(assignRes.body.asset.assigneeName).toBe('Lina Ahmed');

    // Return
    const returnRes = await request(server)
      .patch(`/api/v1/organizations/org_vertex/equipment/assets/${assetId}`)
      .set('Cookie', cookie)
      .send({ status: 'available', returnCondition: 'excellent' });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.asset.status).toBe('available');
    expect(returnRes.body.asset.assigneeName).toBeUndefined();

    // Schedule maintenance
    const maintRes = await request(server)
      .post('/api/v1/organizations/org_vertex/equipment/maintenance')
      .set('Cookie', cookie)
      .send({ assetId, issue: 'Battery check', vendor: 'AppleCare', scheduledDate: '2026-12-20', cost: 120 });
    expect(maintRes.status).toBe(201);
    const maintId = maintRes.body.maintenance.id;

    // Complete maintenance -> asset returns to available
    const completeRes = await request(server)
      .patch(`/api/v1/organizations/org_vertex/equipment/maintenance/${maintId}`)
      .set('Cookie', cookie)
      .send({ status: 'completed' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.maintenance.status).toBe('completed');

    // Retire asset
    const retireRes = await request(server)
      .patch(`/api/v1/organizations/org_vertex/equipment/assets/${assetId}`)
      .set('Cookie', cookie)
      .send({ status: 'retired', retiredReason: 'End of test lifecycle' });
    expect(retireRes.status).toBe(200);
    expect(retireRes.body.asset.status).toBe('retired');

    // Cannot transition out of retired
    const badTransition = await request(server)
      .patch(`/api/v1/organizations/org_vertex/equipment/assets/${assetId}`)
      .set('Cookie', cookie)
      .send({ status: 'assigned', assigneeName: 'Someone' });
    expect(badTransition.status).toBe(400);
    expect(badTransition.body.code).toBe('VALIDATION_ERROR');
  });

  it('enforces permission denial and masks purchaseValue without equipment.asset.financials', async () => {
    const linaCookie = await cookieFor('user_lina');
    const server = app.getHttpServer();

    const listRes = await request(server).get('/api/v1/organizations/org_vertex/equipment/assets').set('Cookie', linaCookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items[0].purchaseValue).toBeUndefined();

    const createRes = await request(server)
      .post('/api/v1/organizations/org_vertex/equipment/assets')
      .set('Cookie', linaCookie)
      .send({ name: 'Unauthorized Laptop', category: 'Laptop' });
    expect(createRes.status).toBe(403);
    expect(createRes.body.code).toBe('ACCESS_DENIED');
  });

  it('enforces tenant isolation and module entitlement checks', async () => {
    const noahCookie = await cookieFor('user_noah'); // member of org_meridian, not org_vertex
    const alexCookie = await cookieFor('user_alex'); // member of org_northstar (no equipment module)
    const server = app.getHttpServer();

    const crossTenant = await request(server).get('/api/v1/organizations/org_vertex/equipment/assets').set('Cookie', noahCookie);
    expect(crossTenant.status).toBe(403);
    expect(crossTenant.body.code).toBe('ACCESS_DENIED');

    const unsubscribed = await request(server).get('/api/v1/organizations/org_northstar/equipment/assets').set('Cookie', alexCookie);
    expect(unsubscribed.status).toBe(403);
    expect(unsubscribed.body.code).toBe('MODULE_NOT_SUBSCRIBED');
  });

  it('returns 400 validation error on invalid asset payload', async () => {
    const cookie = await cookieFor('user_alex');
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_vertex/equipment/assets')
      .set('Cookie', cookie)
      .send({ name: '' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});
