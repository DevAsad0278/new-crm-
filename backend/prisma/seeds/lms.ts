import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

const QUIZ_CORRECT_ANSWERS: Record<string, Record<string, string>> = {
  asmt_001: {
    q1: 'The decision required, recommendation, and deadline',
    q2: 'As soon as a pre-defined threshold is breached',
    q3: 'Clear owner, context, options considered, and call to action',
  },
};

export default async function seedLms(prisma: PrismaClient) {
  const courses = loadSeed<any[]>('courses');
  const batches = loadSeed<any[]>('batches');
  const assessments = loadSeed<any[]>('assessments');
  const certificates = loadSeed<any[]>('certificates');
  const announcements = loadSeed<any[]>('announcements');

  const courseByTitle = new Map<string, string>();

  // 1. Courses & Lessons (+ Maya Patel's initial lesson progress from fixtures)
  for (const c of courses) {
    courseByTitle.set(c.title, c.id);
    const courseData = {
      organizationId: c.organizationId,
      title: c.title,
      category: c.category,
      trainerId: c.trainerId,
      trainerName: c.trainerName,
      status: c.status,
      enrolledStudents: c.enrolledStudents ?? 0,
      completionRate: c.completionRate ?? 0,
      durationHours: c.durationHours ?? 6,
      description: c.description ?? '',
      learningOutcomes: c.learningOutcomes ?? [],
    };
    await prisma.lmsCourse.upsert({
      where: { id: c.id },
      update: courseData,
      create: { id: c.id, ...courseData },
    });

    const lessons = Array.isArray(c.lessons) ? c.lessons : [];
    for (let idx = 0; idx < lessons.length; idx++) {
      const l = lessons[idx];
      const lessonData = {
        organizationId: l.organizationId ?? c.organizationId,
        courseId: c.id,
        moduleTitle: l.moduleTitle,
        title: l.title,
        type: l.type ?? 'recorded_video',
        durationMinutes: l.durationMinutes ?? 15,
        orderIndex: idx,
        transcriptSnippet: l.transcriptSnippet ?? null,
        resources: l.resources ?? [],
      };
      await prisma.lmsLesson.upsert({
        where: { id: l.id },
        update: lessonData,
        create: { id: l.id, ...lessonData },
      });

      if (l.completed !== undefined || l.progressPercent !== undefined) {
        await prisma.lmsLessonProgress.upsert({
          where: { lessonId_userId: { lessonId: l.id, userId: 'user_maya' } },
          update: {
            completed: Boolean(l.completed),
            progressPercent: l.progressPercent ?? (l.completed ? 100 : 0),
          },
          create: {
            organizationId: l.organizationId ?? c.organizationId,
            lessonId: l.id,
            userId: 'user_maya',
            completed: Boolean(l.completed),
            progressPercent: l.progressPercent ?? (l.completed ? 100 : 0),
          },
        });
      }
    }
  }

  // 2. Batches
  for (const b of batches) {
    const courseId = courseByTitle.get(b.courseTitle) ?? null;
    const batchData = {
      organizationId: b.organizationId,
      courseId,
      name: b.name,
      courseTitle: b.courseTitle,
      trainerId: b.trainerName === 'Omar Reed' ? 'user_omar' : null,
      trainerName: b.trainerName,
      startDate: d(b.startDate)!,
      endDate: d(b.endDate)!,
      capacity: b.capacity ?? 50,
      studentCount: b.studentCount ?? 0,
      status: b.status,
    };
    await prisma.lmsBatch.upsert({
      where: { id: b.id },
      update: batchData,
      create: { id: b.id, ...batchData },
    });
  }

  // 3. Enrollments for Maya Patel in published Northstar courses
  const mayaEnrollments = [
    { id: 'enr_maya_001', courseId: 'course_demo_001', batchId: 'batch_001' },
    { id: 'enr_maya_002', courseId: 'course_demo_002', batchId: 'batch_002' },
  ];
  for (const enr of mayaEnrollments) {
    await prisma.lmsEnrollment.upsert({
      where: { courseId_userId: { courseId: enr.courseId, userId: 'user_maya' } },
      update: { batchId: enr.batchId, status: 'active' },
      create: {
        id: enr.id,
        organizationId: 'org_northstar',
        courseId: enr.courseId,
        batchId: enr.batchId,
        userId: 'user_maya',
        studentName: 'Maya Patel',
        studentEmail: 'maya.patel@example.com',
        status: 'active',
      },
    });
  }

  // 4. Assessments & Maya's initial submissions
  for (const a of assessments) {
    const answerKey = QUIZ_CORRECT_ANSWERS[a.id];
    const questions = Array.isArray(a.questions)
      ? a.questions.map((q: any) => ({
          ...q,
          ...(answerKey?.[q.id] ? { correctAnswer: answerKey[q.id] } : {}),
        }))
      : undefined;

    const asmtData = {
      organizationId: a.organizationId,
      courseId: a.courseId,
      courseTitle: a.courseTitle,
      title: a.title,
      kind: a.kind,
      dueAt: d(a.dueAt)!,
      durationMinutes: a.durationMinutes ?? null,
      questions: questions ?? undefined,
      rubric: a.rubric ?? undefined,
    };
    await prisma.lmsAssessment.upsert({
      where: { id: a.id },
      update: asmtData,
      create: { id: a.id, ...asmtData },
    });

    if (a.status === 'submitted' || a.status === 'graded') {
      await prisma.lmsAssessmentSubmission.upsert({
        where: { assessmentId_userId: { assessmentId: a.id, userId: 'user_maya' } },
        update: {
          status: a.status,
          scorePercent: a.scorePercent ?? null,
          feedback: a.feedback ?? null,
        },
        create: {
          organizationId: a.organizationId,
          assessmentId: a.id,
          userId: 'user_maya',
          studentName: 'Maya Patel',
          status: a.status,
          scorePercent: a.scorePercent ?? null,
          feedback: a.feedback ?? null,
          submittedAt: new Date('2026-12-10T10:00:00Z'),
          gradedAt: a.status === 'graded' ? new Date('2026-12-11T15:00:00Z') : null,
          gradedById: a.status === 'graded' ? 'user_omar' : null,
        },
      });
    }
  }

  // 5. Certificates
  for (const cert of certificates) {
    const courseId = courseByTitle.get(cert.courseTitle) ?? null;
    const certData = {
      organizationId: cert.organizationId,
      courseId,
      userId: 'user_maya',
      studentName: cert.studentName,
      courseTitle: cert.courseTitle,
      issuedAt: cert.issuedAt ? d(cert.issuedAt) : null,
      credentialCode: cert.credentialCode,
      status: cert.status,
    };
    await prisma.lmsCertificate.upsert({
      where: { id: cert.id },
      update: certData,
      create: { id: cert.id, ...certData },
    });
  }

  // 6. Announcements
  for (const ann of announcements) {
    const courseId = courseByTitle.get(ann.courseTitle) ?? null;
    const annData = {
      organizationId: ann.organizationId,
      courseId,
      title: ann.title,
      courseTitle: ann.courseTitle,
      authorId: ann.authorName === 'Omar Reed' ? 'user_omar' : null,
      authorName: ann.authorName,
      publishedAt: d(ann.publishedAt) ?? new Date(),
      body: ann.body,
    };
    await prisma.lmsAnnouncement.upsert({
      where: { id: ann.id },
      update: annData,
      create: { id: ann.id, ...annData },
    });
  }

  // 7. Default LMS Settings for org_northstar
  await prisma.lmsSettings.upsert({
    where: { organizationId: 'org_northstar' },
    update: {},
    create: {
      organizationId: 'org_northstar',
      allowSelfEnrollment: false,
      requireApprovalToPublish: true,
      certificatePassPercent: 70,
    },
  });
}
