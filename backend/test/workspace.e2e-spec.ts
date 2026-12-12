import { INestApplication } from '@nestjs/common';
import { createTestApp, login } from './helpers';

describe('Workspace (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('resolves org context by slug or id and enforces tenant isolation', async () => {
    const owner = await login(app, 'alex.morgan@example.com');

    const bySlug = await owner.get('/api/v1/organizations/northstar-learning/context');
    expect(bySlug.status).toBe(200);
    expect(bySlug.body.organization.id).toBe('org_northstar');
    expect(bySlug.body.isDemo).toBe(false);
    expect(bySlug.body.subscription.planName).toBeDefined();

    const byId = await owner.get('/api/v1/organizations/org_northstar/context');
    expect(byId.status).toBe(200);
    expect(byId.body.organization.slug).toBe('northstar-learning');

    // Non-member denied
    const outsider = await login(app, 'daniel.brooks@example.com');
    const denied = await outsider.get('/api/v1/organizations/org_northstar/context');
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe('ACCESS_DENIED');

    // Platform admin gets Support Observer access
    const admin = await login(app, 'elena.vance@example.com');
    const observer = await admin.get('/api/v1/organizations/org_northstar/context');
    expect(observer.status).toBe(200);
    expect(observer.body.membership.roles).toContain('Support Observer');

    // Unknown org -> 404
    const notFound = await owner.get('/api/v1/organizations/nonexistent-org/context');
    expect(notFound.status).toBe(404);
    expect(notFound.body.code).toBe('TENANT_NOT_FOUND');
  });

  it('returns workspace overview and updates settings with permission check', async () => {
    const owner = await login(app, 'alex.morgan@example.com');
    const overview = await owner.get('/api/v1/organizations/org_northstar/overview');
    expect(overview.status).toBe(200);
    expect(typeof overview.body.pendingInvites).toBe('number');
    expect(Array.isArray(overview.body.recentActivity)).toBe(true);
    expect(overview.body.stats).toBeDefined();

    // Non-admin member cannot update settings
    const trainer = await login(app, 'sara.khan@example.com');
    const denied = await trainer
      .patch('/api/v1/organizations/org_northstar/settings')
      .send({ industry: 'Hacked' });
    expect(denied.status).toBe(403);

    const updated = await owner
      .patch('/api/v1/organizations/org_northstar/settings')
      .send({ timezone: 'America/New_York' });
    expect(updated.status).toBe(200);
    expect(updated.body.organization.timezone).toBe('America/New_York');
  });

  it('lists people and enforces owner/self guardrails on member updates', async () => {
    const owner = await login(app, 'alex.morgan@example.com');
    const people = await owner.get('/api/v1/organizations/org_northstar/people');
    expect(people.status).toBe(200);
    expect(people.body.items.length).toBeGreaterThanOrEqual(2);

    const alexMember = people.body.items.find((m: any) => m.email === 'alex.morgan@example.com');
    expect(alexMember).toBeDefined();

    // Cannot deactivate self
    const selfDeact = await owner
      .patch(`/api/v1/organizations/org_northstar/people/${alexMember.id}`)
      .send({ status: 'deactivated' });
    expect(selfDeact.status).toBe(400);

    // Cannot remove last Organization Owner role
    const removeOwner = await owner
      .patch(`/api/v1/organizations/org_northstar/people/${alexMember.id}`)
      .send({ roles: ['Trainer'] });
    expect(removeOwner.status).toBe(400);

    // Cross-tenant memberId -> 404
    const vertexPeople = await owner.get('/api/v1/organizations/org_vertex/people');
    const vertexMember = vertexPeople.body.items[0];
    const crossTenant = await owner
      .patch(`/api/v1/organizations/org_northstar/people/${vertexMember.id}`)
      .send({ department: 'Wrong' });
    expect(crossTenant.status).toBe(404);
  });

  it('manages roles with permission catalog validation and system role protection', async () => {
    const owner = await login(app, 'alex.morgan@example.com');
    const rolesRes = await owner.get('/api/v1/organizations/org_northstar/roles');
    expect(rolesRes.status).toBe(200);
    const ownerRole = rolesRes.body.items.find((r: any) => r.name === 'Organization Owner');
    expect(ownerRole).toBeDefined();

    // System role cannot be modified
    const sysPatch = await owner
      .patch(`/api/v1/organizations/org_northstar/roles/${ownerRole.id}`)
      .send({ permissions: ['workspace.people.read'] });
    expect(sysPatch.status).toBe(403);

    // Invalid permission key rejected
    const badRole = await owner
      .post('/api/v1/organizations/org_northstar/roles')
      .send({ name: `BadRole-${Date.now()}`, permissions: ['nonexistent.perm.key'] });
    expect(badRole.status).toBe(400);

    // Create & update valid custom role
    const roleName = `Curriculum Lead ${Date.now()}`;
    const created = await owner
      .post('/api/v1/organizations/org_northstar/roles')
      .send({
        name: roleName,
        description: 'Manages courses',
        permissions: ['lms.course.read', 'lms.course.manage'],
      });
    expect(created.status).toBe(201);
    expect(created.body.role.name).toBe(roleName);

    const patched = await owner
      .patch(`/api/v1/organizations/org_northstar/roles/${created.body.role.id}`)
      .send({ permissions: ['lms.*'] });
    expect(patched.status).toBe(200);
    expect(patched.body.role.permissions).toEqual(['lms.*']);
  });

  it('creates, resends, and revokes invitations with duplicate checks', async () => {
    const owner = await login(app, 'alex.morgan@example.com');
    const email = `ws.invite.${Date.now()}@example.com`;

    // Existing member rejected
    const existingMember = await owner
      .post('/api/v1/organizations/org_northstar/invitations')
      .send({ email: 'sara.khan@example.com', roles: ['Trainer'] });
    expect(existingMember.status).toBe(400);

    // Create invitation
    const created = await owner
      .post('/api/v1/organizations/org_northstar/invitations')
      .send({ email, roles: ['Trainer'], department: 'Engineering' });
    expect(created.status).toBe(201);
    const invId = created.body.invitation.id;
    const firstToken = created.body.invitation.token;

    // Duplicate pending rejected
    const dup = await owner
      .post('/api/v1/organizations/org_northstar/invitations')
      .send({ email, roles: ['Trainer'] });
    expect(dup.status).toBe(400);

    // Resend generates new token
    const resent = await owner
      .patch(`/api/v1/organizations/org_northstar/invitations/${invId}`)
      .send({ status: 'pending' });
    expect(resent.status).toBe(200);
    expect(resent.body.invitation.token).not.toBe(firstToken);

    // Revoke
    const revoked = await owner
      .patch(`/api/v1/organizations/org_northstar/invitations/${invId}`)
      .send({ status: 'revoked' });
    expect(revoked.status).toBe(200);
    expect(revoked.body.invitation.status).toBe('revoked');
  });
});
