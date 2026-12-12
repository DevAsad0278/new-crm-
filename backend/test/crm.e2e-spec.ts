import { INestApplication } from '@nestjs/common';
import { createTestApp, login } from './helpers';

describe('CRM Module (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists leads, contacts, companies, activities, tasks, automation, and reports for meridian CRM manager', async () => {
    const agent = await login(app, 'noah.williams@example.com');

    const leadsRes = await agent.get('/api/v1/organizations/org_meridian/crm/leads').expect(200);
    expect(Array.isArray(leadsRes.body.items)).toBe(true);
    expect(leadsRes.body.items.length).toBeGreaterThanOrEqual(5);
    expect(leadsRes.body.items[0].email).toContain('@');

    const contactsRes = await agent.get('/api/v1/organizations/org_meridian/crm/contacts').expect(200);
    expect(contactsRes.body.items.length).toBeGreaterThanOrEqual(3);

    const companiesRes = await agent.get('/api/v1/organizations/org_meridian/crm/companies').expect(200);
    expect(companiesRes.body.items.length).toBeGreaterThanOrEqual(3);

    const actsRes = await agent.get('/api/v1/organizations/org_meridian/crm/activities').expect(200);
    expect(actsRes.body.items.length).toBeGreaterThanOrEqual(4);

    const autoRes = await agent.get('/api/v1/organizations/org_meridian/crm/automation').expect(200);
    expect(autoRes.body.items.length).toBeGreaterThanOrEqual(2);

    const repRes = await agent.get('/api/v1/organizations/org_meridian/crm/reports').expect(200);
    expect(repRes.body.totalLeads).toBeGreaterThanOrEqual(5);
    expect(Array.isArray(repRes.body.byStage)).toBe(true);
  });

  it('creates, gets detail, moves stage with history & note, and deletes a lead', async () => {
    const agent = await login(app, 'noah.williams@example.com');

    const createRes = await agent
      .post('/api/v1/organizations/meridian-trade/crm/leads')
      .send({ name: 'Test Prospect', company: 'Acme Freight', email: 'test@acme.test', estimatedValue: 32000 })
      .expect(201);

    const leadId = createRes.body.lead.id;
    expect(createRes.body.lead.stage).toBe('new');
    expect(createRes.body.lead.currency).toBe('GBP');
    expect(createRes.body.lead.stageHistory).toHaveLength(1);

    const detailRes = await agent.get(`/api/v1/organizations/org_meridian/crm/leads/${leadId}`).expect(200);
    expect(detailRes.body.lead.id).toBe(leadId);

    const patchRes = await agent
      .patch(`/api/v1/organizations/org_meridian/crm/leads/${leadId}`)
      .send({ stage: 'qualified', note: 'Qualified on discovery call' })
      .expect(200);
    expect(patchRes.body.lead.stage).toBe('qualified');
    expect(patchRes.body.lead.stageHistory).toHaveLength(2);
    expect(patchRes.body.lead.notes).toHaveLength(1);

    await agent.delete(`/api/v1/organizations/org_meridian/crm/leads/${leadId}`).expect(200);
    await agent.get(`/api/v1/organizations/org_meridian/crm/leads/${leadId}`).expect(404);
  });

  it('creates and updates a CRM task and toggles an automation rule', async () => {
    const agent = await login(app, 'noah.williams@example.com');

    const taskRes = await agent
      .post('/api/v1/organizations/org_meridian/crm/tasks')
      .send({ subject: 'Prepare Q1 renewal deck', leadName: 'Claire Ashworth' })
      .expect(201);
    expect(taskRes.body.activity.type).toBe('task');

    const tasksList = await agent.get('/api/v1/organizations/org_meridian/crm/tasks').expect(200);
    expect(tasksList.body.items.some((t: any) => t.id === taskRes.body.activity.id)).toBe(true);

    await agent
      .patch(`/api/v1/organizations/org_meridian/crm/tasks/${taskRes.body.activity.id}`)
      .send({ status: 'completed' })
      .expect(200);

    const autoList = await agent.get('/api/v1/organizations/org_meridian/crm/automation').expect(200);
    const rule = autoList.body.items[0];
    const toggled = await agent
      .patch(`/api/v1/organizations/org_meridian/crm/automation/${rule.id}`)
      .send({ enabled: !rule.enabled })
      .expect(200);
    expect(toggled.body.rule.enabled).toBe(!rule.enabled);
  });

  it('enforces validation errors, tenant isolation, permission denial, and module entitlement', async () => {
    const noah = await login(app, 'noah.williams@example.com');
    const valRes = await noah
      .post('/api/v1/organizations/org_meridian/crm/leads')
      .send({ name: '' })
      .expect(400);
    expect(valRes.body.code).toBe('VALIDATION_ERROR');

    // Cross-tenant lead id (lead_006 belongs to org_vertex)
    await noah.get('/api/v1/organizations/org_meridian/crm/leads/lead_006').expect(404);

    // User from another org (org_vertex) accessing org_meridian
    const daniel = await login(app, 'daniel.brooks@example.com');
    await daniel.get('/api/v1/organizations/org_meridian/crm/leads').expect(403);

    // Permission denied (eva.chen has finance.* only in org_meridian)
    const eva = await login(app, 'eva.chen@example.com');
    const permRes = await eva.get('/api/v1/organizations/org_meridian/crm/leads').expect(403);
    expect(permRes.body.code).toBe('ACCESS_DENIED');

    // Module not subscribed (org_northstar does not have crm)
    const alex = await login(app, 'alex.morgan@example.com');
    const modRes = await alex.get('/api/v1/organizations/org_northstar/crm/leads').expect(403);
    expect(modRes.body.code).toBe('MODULE_NOT_SUBSCRIBED');
  });
});
