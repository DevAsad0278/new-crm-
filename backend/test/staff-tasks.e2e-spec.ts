import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './helpers';

describe('Staff Tasks Module (e2e)', () => {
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

  it('lists tasks, projects, teams, settings, and reports for meridian manager', async () => {
    const cookie = cookieFor('user_morgan');

    const tasksRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/staff-tasks/tasks')
      .set('Cookie', cookie);
    expect(tasksRes.status).toBe(200);
    expect(tasksRes.body.items.length).toBeGreaterThanOrEqual(5);

    const projRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/staff-tasks/projects')
      .set('Cookie', cookie);
    expect(projRes.status).toBe(200);
    expect(projRes.body.items.length).toBeGreaterThan(0);

    const teamsRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/staff-tasks/teams')
      .set('Cookie', cookie);
    expect(teamsRes.status).toBe(200);
    expect(teamsRes.body.items.length).toBeGreaterThan(0);

    const repRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/staff-tasks/reports/overview')
      .set('Cookie', cookie);
    expect(repRes.status).toBe(200);
    expect(repRes.body.summary.total).toBeGreaterThan(0);
  });

  it('scopes staff member to only their assigned/created/shared tasks', async () => {
    const rileyCookie = cookieFor('user_riley');
    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/staff-tasks/tasks')
      .set('Cookie', rileyCookie);
    expect(res.status).toBe(200);
    // task_demo_002 is assigned to Morgan, created by Morgan -> Riley should NOT see it
    expect(res.body.items.some((t: any) => t.id === 'task_demo_002')).toBe(false);

    const deniedDetail = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/staff-tasks/tasks/task_demo_002')
      .set('Cookie', rileyCookie);
    expect(deniedDetail.status).toBe(403);
  });

  it('creates a task, adds checklist/comment, submits for review, and manager approves', async () => {
    const morganCookie = cookieFor('user_morgan');
    const rileyCookie = cookieFor('user_riley');

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_meridian/staff-tasks/tasks')
      .set('Cookie', morganCookie)
      .send({
        title: 'Verify Q4 fire drill log',
        assigneeId: 'user_riley',
        priority: 'high',
        dueAt: '2026-12-22',
        requiresReview: true,
        checklist: ['Inspect lobby binder', 'Upload signed sheet'],
      });
    expect(createRes.status).toBe(201);
    const taskId = createRes.body.task.id;
    expect(createRes.body.task.assigneeName).toBe('Riley Chen');
    expect(createRes.body.task.checklist.length).toBe(2);

    // Riley cannot directly mark a requiresReview task completed
    const selfCompleteRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_meridian/staff-tasks/tasks/${taskId}`)
      .set('Cookie', rileyCookie)
      .send({ status: 'completed' });
    expect(selfCompleteRes.status).toBe(403);
    expect(selfCompleteRes.body.code).toBe('ACCESS_DENIED');

    // Riley adds comment & submits for review
    const commentRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/org_meridian/staff-tasks/tasks/${taskId}/comments`)
      .set('Cookie', rileyCookie)
      .send({ body: 'Binder verified and ready for review.' });
    expect(commentRes.status).toBe(201);

    const submitRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/org_meridian/staff-tasks/tasks/${taskId}/submit-for-review`)
      .set('Cookie', rileyCookie);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.task.status).toBe('in_review');

    // Morgan approves completion
    const approveRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/org_meridian/staff-tasks/tasks/${taskId}/approve`)
      .set('Cookie', morganCookie)
      .send({ reviewNote: 'Looks great!' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.task.status).toBe('completed');
    expect(approveRes.body.task.progress).toBe(100);
  });

  it('rejects creating a task with an assignee outside the organization', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_meridian/staff-tasks/tasks')
      .set('Cookie', cookieFor('user_morgan'))
      .send({
        title: 'Cross-tenant assign test',
        assigneeId: 'user_sara',
        dueAt: '2026-12-22',
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('denies task creation for staff without staff_tasks.task.create permission', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_meridian/staff-tasks/tasks')
      .set('Cookie', cookieFor('user_riley'))
      .send({
        title: 'Unauthorized task',
        dueAt: '2026-12-22',
      });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCESS_DENIED');
  });

  it('enforces tenant isolation and module entitlement', async () => {
    const nonMemberRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_meridian/staff-tasks/tasks')
      .set('Cookie', cookieFor('user_sara'));
    expect(nonMemberRes.status).toBe(403);
    expect(nonMemberRes.body.code).toBe('ACCESS_DENIED');

    const unsubscribedRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/staff-tasks/tasks')
      .set('Cookie', cookieFor('user_alex'));
    expect(unsubscribedRes.status).toBe(403);
    expect(unsubscribedRes.body.code).toBe('MODULE_NOT_SUBSCRIBED');
  });
});
