import { INestApplication } from '@nestjs/common';
import { createTestApp, login } from './helpers';

describe('Recruitment Module (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists jobs, candidates, interviews, offers, and reports for meridian recruiter', async () => {
    const agent = await login(app, 'alex.morgan@example.com');

    const jobsRes = await agent.get('/api/v1/organizations/org_meridian/recruitment/jobs').expect(200);
    expect(jobsRes.body.items.length).toBeGreaterThanOrEqual(3);

    const jobDetail = await agent.get('/api/v1/organizations/org_meridian/recruitment/jobs/job_001').expect(200);
    expect(jobDetail.body.job.id).toBe('job_001');
    expect(Array.isArray(jobDetail.body.candidates)).toBe(true);

    const candsRes = await agent.get('/api/v1/organizations/org_meridian/recruitment/candidates').expect(200);
    expect(candsRes.body.items.length).toBeGreaterThanOrEqual(3);

    const candDetail = await agent.get('/api/v1/organizations/org_meridian/recruitment/candidates/cand_001').expect(200);
    expect(candDetail.body.candidate.offerSummary).toBeDefined();
    expect(candDetail.body.candidate.interviewerFeedback.length).toBeGreaterThanOrEqual(1);

    const intsRes = await agent.get('/api/v1/organizations/org_meridian/recruitment/interviews').expect(200);
    expect(intsRes.body.items.length).toBeGreaterThanOrEqual(2);

    const offersRes = await agent.get('/api/v1/organizations/org_meridian/recruitment/offers').expect(200);
    expect(offersRes.body.items.length).toBeGreaterThanOrEqual(1);

    const repRes = await agent.get('/api/v1/organizations/org_meridian/recruitment/reports').expect(200);
    expect(repRes.body.totalJobs).toBeGreaterThanOrEqual(3);
  });

  it('creates a job, adds a candidate, moves stage, schedules interview, and submits feedback', async () => {
    const agent = await login(app, 'alex.morgan@example.com');

    const jobRes = await agent
      .post('/api/v1/organizations/org_meridian/recruitment/jobs')
      .send({ title: 'Solutions Engineer', department: 'Engineering', location: 'Remote' })
      .expect(201);
    const jobId = jobRes.body.job.id;
    expect(jobRes.body.job.status).toBe('published');

    const candRes = await agent
      .post('/api/v1/organizations/org_meridian/recruitment/candidates')
      .send({ jobId, name: 'Maya Lin', email: 'maya.lin@example.com', source: 'Referral' })
      .expect(201);
    const candId = candRes.body.candidate.id;
    expect(candRes.body.candidate.stage).toBe('applied');

    const ivRes = await agent
      .post('/api/v1/organizations/org_meridian/recruitment/interviews')
      .send({
        candidateId: candId,
        panel: ['Noah Williams'],
        scheduledAt: '2026-12-20T10:00:00Z',
        format: 'Video',
      })
      .expect(201);
    expect(ivRes.body.interview.status).toBe('scheduled');

    await agent
      .post(`/api/v1/organizations/org_meridian/recruitment/candidates/${candId}/feedback`)
      .send({ score: 4.5, recommendation: 'Strong Hire', notes: 'Great systems architecture.' })
      .expect(201);

    const offerRes = await agent
      .patch(`/api/v1/organizations/org_meridian/recruitment/candidates/${candId}`)
      .send({
        stage: 'offer',
        offer: { compensation: '£75,000', startDate: '2027-02-01', status: 'pending' },
      })
      .expect(200);
    expect(offerRes.body.candidate.stage).toBe('offer');
    expect(offerRes.body.candidate.offerSummary.compensation).toBe('£75,000');

    // Rejecting invalid transition: hired -> applied
    await agent
      .patch(`/api/v1/organizations/org_meridian/recruitment/candidates/${candId}`)
      .send({ stage: 'hired' })
      .expect(200);
    const invalidMove = await agent
      .patch(`/api/v1/organizations/org_meridian/recruitment/candidates/${candId}`)
      .send({ stage: 'applied' })
      .expect(400);
    expect(invalidMove.body.code).toBe('VALIDATION_ERROR');
  });

  it('enforces validation, tenant isolation, permission denial, and module entitlement', async () => {
    const alexOwner = await login(app, 'alex.morgan@example.com');
    const valRes = await alexOwner
      .post('/api/v1/organizations/org_meridian/recruitment/jobs')
      .send({ title: '' })
      .expect(400);
    expect(valRes.body.code).toBe('VALIDATION_ERROR');

    // Tenant isolation: daniel from org_vertex cannot access org_meridian
    const daniel = await login(app, 'daniel.brooks@example.com');
    await daniel.get('/api/v1/organizations/org_meridian/recruitment/jobs').expect(403);

    // Permission denial: eva.chen in org_meridian lacks recruitment permissions
    const eva = await login(app, 'eva.chen@example.com');
    const permRes = await eva.get('/api/v1/organizations/org_meridian/recruitment/jobs').expect(403);
    expect(permRes.body.code).toBe('ACCESS_DENIED');

    // Module not subscribed: org_northstar does not have recruitment
    const alex = await login(app, 'alex.morgan@example.com');
    const modRes = await alex.get('/api/v1/organizations/org_northstar/recruitment/jobs').expect(403);
    expect(modRes.body.code).toBe('MODULE_NOT_SUBSCRIBED');
  });
});
