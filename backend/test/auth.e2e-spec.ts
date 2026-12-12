import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, DEMO_PASSWORD, login } from './helpers';

describe('Auth, Me & Onboarding (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects invalid credentials and validation errors on sign-in', async () => {
    const bad = await request(app.getHttpServer())
      .post('/api/v1/auth/sign-in')
      .send({ email: 'alex.morgan@example.com', password: 'wrong-password' });
    expect(bad.status).toBe(401);
    expect(bad.body.code).toBe('UNAUTHENTICATED');

    const invalid = await request(app.getHttpServer())
      .post('/api/v1/auth/sign-in')
      .send({ email: 'not-an-email', password: '' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('VALIDATION_ERROR');
  });

  it('signs in, reads /me, updates /me, and signs out', async () => {
    const agent = request.agent(app.getHttpServer());
    const signIn = await agent
      .post('/api/v1/auth/sign-in')
      .send({ email: 'alex.morgan@example.com', password: DEMO_PASSWORD });
    expect(signIn.status).toBe(200);
    expect(signIn.body.user.email).toBe('alex.morgan@example.com');
    expect(signIn.body.user.memberships.length).toBeGreaterThanOrEqual(1);
    expect(signIn.body.user.passwordHash).toBeUndefined();

    const me = await agent.get('/api/v1/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('alex.morgan@example.com');

    const origTitle = me.body.user.title;
    const patched = await agent.patch('/api/v1/me').send({ title: 'Chief Workspace Officer' });
    expect(patched.status).toBe(200);
    expect(patched.body.user.title).toBe('Chief Workspace Officer');

    await agent.patch('/api/v1/me').send({ title: origTitle });

    const out = await agent.post('/api/v1/auth/sign-out');
    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);

    const afterOut = await agent.get('/api/v1/me');
    expect(afterOut.status).toBe(401);
  });

  it('handles forgot-password and single-use reset-password flow', async () => {
    const unknown = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.ok).toBe(true);
    expect(unknown.body.devResetToken).toBeUndefined();

    const forgot = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'sara.khan@example.com' });
    expect(forgot.status).toBe(200);
    expect(forgot.body.ok).toBe(true);
    expect(typeof forgot.body.devResetToken).toBe('string');

    const token = forgot.body.devResetToken;
    const newPassword = 'NewPassword123!';

    const reset = await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token, password: newPassword });
    expect(reset.status).toBe(200);
    expect(reset.body.ok).toBe(true);

    // Single-use check
    const reuse = await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token, password: newPassword });
    expect(reuse.status).toBe(400);

    // Sign in with new password
    const agent = await login(app, 'sara.khan@example.com', newPassword);
    const me = await agent.get('/api/v1/me');
    expect(me.status).toBe(200);

    // Restore original password so other tests keep using DEMO_PASSWORD
    const restore = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'sara.khan@example.com' });
    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: restore.body.devResetToken, password: DEMO_PASSWORD });
  });

  it('validates invitation tokens and accepts an invite', async () => {
    const unknown = await request(app.getHttpServer()).get('/api/v1/auth/invitations/does-not-exist');
    expect(unknown.status).toBe(404);

    const expired = await request(app.getHttpServer()).get('/api/v1/auth/invitations/demo-invite-expired');
    expect(expired.status).toBe(410);

    const valid = await request(app.getHttpServer()).get('/api/v1/auth/invitations/demo-invite-valid');
    expect(valid.status).toBe(200);
    expect(valid.body.organizationSlug).toBe('northstar-learning');
    expect(valid.body.invitation.email).toBe('nadia.foster@example.com');

    // Create a fresh invite and accept it
    const owner = await login(app, 'alex.morgan@example.com');
    const uniqueEmail = `invitee.${Date.now()}@example.com`;
    const createdInv = await owner
      .post('/api/v1/organizations/org_northstar/invitations')
      .send({ email: uniqueEmail, roles: ['Trainer'], department: 'Science' });
    expect(createdInv.status).toBe(201);
    const invToken = createdInv.body.invitation.token;

    const acceptAgent = request.agent(app.getHttpServer());
    const accepted = await acceptAgent.post('/api/v1/auth/accept-invite').send({
      token: invToken,
      name: 'Invited Tester',
      password: 'Password123!',
    });
    expect(accepted.status).toBe(200);
    expect(accepted.body.ok).toBe(true);
    expect(accepted.body.redirectSlug).toBe('northstar-learning');

    const me = await acceptAgent.get('/api/v1/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(uniqueEmail);
  });

  it('creates a new organization via onboarding with trialing entitlements', async () => {
    const unauth = await request(app.getHttpServer())
      .post('/api/v1/onboarding')
      .send({ name: 'Unauth Org' });
    expect(unauth.status).toBe(401);

    const agent = await login(app, 'alex.morgan@example.com');
    const orgName = `Test Workspace ${Date.now()}`;
    const res = await agent.post('/api/v1/onboarding').send({
      name: orgName,
      industry: 'Technology',
      orgType: 'business',
      country: 'United States',
      timezone: 'America/New_York',
      currency: 'USD',
      planId: 'plan_professional',
      modules: ['hr', 'crm'],
      invites: [`new.teammate.${Date.now()}@example.com`],
    });
    expect(res.status).toBe(201);
    expect(res.body.organization.name).toBe(orgName);

    const ctx = await agent.get(`/api/v1/organizations/${res.body.organization.slug}/context`);
    expect(ctx.status).toBe(200);
    expect(ctx.body.isDemo).toBe(false);
    expect(ctx.body.subscription.status).toBe('trialing');
    expect(ctx.body.entitlements.map((e: any) => e.module).sort()).toEqual(['crm', 'hr']);
  });
});
