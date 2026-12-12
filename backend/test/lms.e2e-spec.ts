import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './helpers';

describe('LMS Module (e2e)', () => {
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

  it('denies unauthenticated requests', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/organizations/org_northstar/lms/courses');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHENTICATED');
  });

  it('denies access to an organization without LMS module entitlement', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_vertex/lms/courses')
      .set('Cookie', cookieFor('user_alex'));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('MODULE_NOT_SUBSCRIBED');
  });

  it('enforces tenant isolation for non-members of org_northstar', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/lms/courses')
      .set('Cookie', cookieFor('user_daniel'));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCESS_DENIED');
  });

  it('scopes student courses to enrolled published courses and strips quiz answer keys', async () => {
    const coursesRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/lms/courses')
      .set('Cookie', cookieFor('user_maya'));
    expect(coursesRes.status).toBe(200);
    const items = coursesRes.body.items;
    expect(Array.isArray(items)).toBe(true);
    expect(items.every((c: any) => c.status === 'published')).toBe(true);
    expect(items.some((c: any) => c.id === 'course_demo_003')).toBe(false);

    const asmtRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/lms/assessments')
      .set('Cookie', cookieFor('user_maya'));
    expect(asmtRes.status).toBe(200);
    const quiz = asmtRes.body.items.find((a: any) => a.id === 'asmt_001');
    expect(quiz).toBeDefined();
    expect(quiz.questions[0].correctAnswer).toBeUndefined();
  });

  it('enforces permissions for student and trainer mutations', async () => {
    const studentCreate = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/courses')
      .set('Cookie', cookieFor('user_maya'))
      .send({ title: 'Unauthorized Course' });
    expect(studentCreate.status).toBe(403);
    expect(studentCreate.body.code).toBe('ACCESS_DENIED');

    const studentReports = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/lms/reports')
      .set('Cookie', cookieFor('user_maya'));
    expect(studentReports.status).toBe(403);

    const trainerPublish = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/courses/course_demo_003/publish')
      .set('Cookie', cookieFor('user_omar'));
    expect(trainerPublish.status).toBe(403);
    expect(trainerPublish.body.code).toBe('ACCESS_DENIED');
  });

  it('validates course creation input', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/courses')
      .set('Cookie', cookieFor('user_sara'))
      .send({ title: '' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('supports admin course lifecycle, lessons, batches, enrollments, and announcements', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/courses')
      .set('Cookie', cookieFor('user_sara'))
      .send({
        title: 'Operational Security Basics',
        category: 'Compliance',
        description: 'Core security hygiene for teams.',
        trainerId: 'user_omar',
      });
    expect(createRes.status).toBe(201);
    const courseId = createRes.body.course.id;
    expect(createRes.body.course.status).toBe('draft');
    expect(createRes.body.course.trainerName).toBe('Omar Reed');

    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/org_northstar/lms/courses/${courseId}`)
      .set('Cookie', cookieFor('user_sara'))
      .send({ durationHours: 8 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.course.durationHours).toBe(8);

    const lessonRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/org_northstar/lms/courses/${courseId}/lessons`)
      .set('Cookie', cookieFor('user_sara'))
      .send({ moduleTitle: 'Module 1', title: 'Password Hygiene', type: 'reading', durationMinutes: 12 });
    expect(lessonRes.status).toBe(201);
    const lessonId = lessonRes.body.lesson.id;

    const publishRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/org_northstar/lms/courses/${courseId}/publish`)
      .set('Cookie', cookieFor('user_sara'));
    expect(publishRes.status).toBe(201);
    expect(publishRes.body.course.status).toBe('published');

    const batchRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/batches')
      .set('Cookie', cookieFor('user_sara'))
      .send({
        name: 'Security Cohort 1',
        courseId,
        startDate: '2027-02-01',
        endDate: '2027-03-01',
        capacity: 30,
      });
    expect(batchRes.status).toBe(201);
    const batchId = batchRes.body.batch.id;

    const enrollRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/enrollments')
      .set('Cookie', cookieFor('user_sara'))
      .send({ courseId, batchId, userId: 'user_maya' });
    expect(enrollRes.status).toBe(201);

    const annRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/announcements')
      .set('Cookie', cookieFor('user_sara'))
      .send({ title: 'Welcome to Security Cohort', body: 'Please complete Module 1 this week.', courseId, batchId });
    expect(annRes.status).toBe(201);

    // Cleanup created course (cascades lessons & enrollments)
    const delLesson = await request(app.getHttpServer())
      .delete(`/api/v1/organizations/org_northstar/lms/lessons/${lessonId}`)
      .set('Cookie', cookieFor('user_sara'));
    expect(delLesson.status).toBe(200);
  });

  it('auto-grades student quiz submission, tracks lesson completion, and issues verifiable certificate', async () => {
    const submitRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/assessments/asmt_001')
      .set('Cookie', cookieFor('user_maya'))
      .send({
        answers: {
          q1: 'The decision required, recommendation, and deadline',
          q2: 'As soon as a pre-defined threshold is breached',
          q3: 'Clear owner, context, options considered, and call to action',
        },
      });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.assessment.status).toBe('graded');
    expect(submitRes.body.assessment.scorePercent).toBe(100);

    // Complete remaining lesson in course_demo_001 -> auto-issues certificate
    const progRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/lessons/lesson_demo_002/progress')
      .set('Cookie', cookieFor('user_maya'))
      .send({ progressPercent: 100, completed: true });
    expect(progRes.status).toBe(201);
    expect(progRes.body.lesson.completed).toBe(true);
    expect(progRes.body.courseCompletionRate).toBe(100);

    const certsRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/lms/certificates')
      .set('Cookie', cookieFor('user_maya'));
    expect(certsRes.status).toBe(200);
    const issued = certsRes.body.items.find((c: any) => c.courseTitle === 'Workplace Communication' && c.status === 'issued');
    expect(issued).toBeDefined();

    const verifyRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/org_northstar/lms/certificates/verify/${issued.credentialCode}`)
      .set('Cookie', cookieFor('user_maya'));
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.valid).toBe(true);
  });

  it('allows trainer to grade submitted assignment and view reports/students', async () => {
    const gradeRes = await request(app.getHttpServer())
      .post('/api/v1/organizations/org_northstar/lms/assessments/asmt_002/grade')
      .set('Cookie', cookieFor('user_omar'))
      .send({ studentId: 'user_maya', scorePercent: 94, feedback: 'Strong escalation triggers.' });
    expect(gradeRes.status).toBe(201);
    expect(gradeRes.body.assessment.status).toBe('graded');
    expect(gradeRes.body.assessment.scorePercent).toBe(94);

    const reportsRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/org_northstar/lms/reports')
      .set('Cookie', cookieFor('user_sara'));
    expect(reportsRes.status).toBe(200);
    expect(typeof reportsRes.body.publishedCourses).toBe('number');
  });
});
