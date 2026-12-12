import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ApiError } from '../common/api-error';
import { AuditService } from '../common/audit.service';
import { TenantContext } from '../common/decorators';
import { dateOnly, iso, num, parseDate, stripNull } from '../common/format';
import { hasPermission } from '../common/permissions';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAnnouncementDto,
  CreateAssessmentDto,
  CreateBatchDto,
  CreateCourseDto,
  CreateEnrollmentDto,
  CreateLessonDto,
  GradeAssessmentDto,
  IssueCertificateDto,
  ReorderLessonsDto,
  SubmitOrGradeAssessmentDto,
  UpdateBatchDto,
  UpdateCourseDto,
  UpdateLessonDto,
  UpdateLessonProgressDto,
  UpdateLmsSettingsDto,
} from './lms.dto';

@Injectable()
export class LmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private resolveLmsRole(t: TenantContext): 'admin' | 'trainer' | 'student' {
    const r = t.membership.lmsRole;
    if (r === 'admin' || r === 'trainer' || r === 'student') return r;
    if (hasPermission(t.membership.permissions, 'lms.course.manage')) return 'admin';
    if (hasPermission(t.membership.permissions, 'lms.assessment.grade')) return 'trainer';
    return 'student';
  }

  private serializeLesson(l: any, progress?: { completed: boolean; progressPercent: number }) {
    return stripNull({
      id: l.id,
      courseId: l.courseId,
      organizationId: l.organizationId,
      moduleTitle: l.moduleTitle,
      title: l.title,
      type: l.type,
      durationMinutes: num(l.durationMinutes),
      completed: progress ? progress.completed : false,
      progressPercent: progress ? progress.progressPercent : 0,
      transcriptSnippet: l.transcriptSnippet ?? undefined,
      resources: Array.isArray(l.resources) ? l.resources : [],
    });
  }

  private serializeCourse(c: any, progressByLessonId?: Map<string, { completed: boolean; progressPercent: number }>) {
    const lessons = Array.isArray(c.lessons)
      ? c.lessons.map((l: any) => this.serializeLesson(l, progressByLessonId?.get(l.id)))
      : [];
    return stripNull({
      id: c.id,
      organizationId: c.organizationId,
      title: c.title,
      category: c.category,
      trainerId: c.trainerId,
      trainerName: c.trainerName,
      status: c.status,
      enrolledStudents: num(c.enrolledStudents),
      completionRate: num(c.completionRate),
      durationHours: num(c.durationHours),
      description: c.description,
      learningOutcomes: Array.isArray(c.learningOutcomes) ? c.learningOutcomes : [],
      lessons,
    });
  }

  private serializeBatch(b: any) {
    return stripNull({
      id: b.id,
      organizationId: b.organizationId,
      courseId: b.courseId ?? undefined,
      name: b.name,
      courseTitle: b.courseTitle,
      trainerName: b.trainerName,
      startDate: dateOnly(b.startDate)!,
      endDate: dateOnly(b.endDate)!,
      capacity: num(b.capacity),
      studentCount: num(b.studentCount),
      status: b.status,
    });
  }

  private serializeAssessment(a: any, submission: any | null, includeAnswers: boolean) {
    const rawQuestions = Array.isArray(a.questions) ? a.questions : undefined;
    const questions = rawQuestions
      ? rawQuestions.map((q: any) =>
          includeAnswers
            ? q
            : { id: q.id, prompt: q.prompt, options: q.options },
        )
      : undefined;

    return stripNull({
      id: a.id,
      organizationId: a.organizationId,
      courseId: a.courseId,
      courseTitle: a.courseTitle,
      title: a.title,
      kind: a.kind,
      dueAt: dateOnly(a.dueAt)!,
      durationMinutes: a.durationMinutes ?? undefined,
      status: submission?.status ?? 'available',
      scorePercent: submission?.scorePercent ?? undefined,
      feedback: submission?.feedback ?? undefined,
      questions,
      rubric: Array.isArray(a.rubric) ? a.rubric : undefined,
    });
  }

  private serializeCertificate(c: any) {
    return stripNull({
      id: c.id,
      organizationId: c.organizationId,
      studentName: c.studentName,
      courseTitle: c.courseTitle,
      issuedAt: dateOnly(c.issuedAt) ?? '',
      credentialCode: c.credentialCode,
      status: c.status,
    });
  }

  private serializeAnnouncement(a: any) {
    return stripNull({
      id: a.id,
      organizationId: a.organizationId,
      title: a.title,
      courseTitle: a.courseTitle,
      authorName: a.authorName,
      publishedAt: iso(a.publishedAt)!,
      body: a.body,
    });
  }

  private async getProgressMap(organizationId: string, userId: string) {
    const rows = await this.prisma.lmsLessonProgress.findMany({
      where: { organizationId, userId },
    });
    return new Map(rows.map((r) => [r.lessonId, { completed: r.completed, progressPercent: r.progressPercent }]));
  }

  private async assertCourseInOrg(organizationId: string, courseId: string) {
    const course = await this.prisma.lmsCourse.findFirst({
      where: { id: courseId, organizationId },
      include: { lessons: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!course) throw ApiError.notFound('Course not found.');
    return course;
  }

  private async assertStudentEnrolled(organizationId: string, courseId: string, userId: string, courseStatus: string) {
    if (courseStatus !== 'published') throw ApiError.notFound('Course not found.');
    const enr = await this.prisma.lmsEnrollment.findUnique({
      where: { courseId_userId: { courseId, userId } },
    });
    if (!enr || enr.status === 'dropped') {
      throw ApiError.denied('You are not enrolled in this course.');
    }
  }

  // ---------------- COURSES ----------------

  async listCourses(t: TenantContext) {
    const role = this.resolveLmsRole(t);
    const where: any = { organizationId: t.org.id };
    if (role === 'student') {
      where.status = 'published';
      where.enrollments = { some: { userId: t.user.id, status: { in: ['active', 'completed'] } } };
    } else if (role === 'trainer' && !hasPermission(t.membership.permissions, 'lms.course.manage')) {
      where.trainerId = t.user.id;
    }

    const [courses, progressMap] = await Promise.all([
      this.prisma.lmsCourse.findMany({
        where,
        include: { lessons: { orderBy: { orderIndex: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.getProgressMap(t.org.id, t.user.id),
    ]);

    return { items: courses.map((c) => this.serializeCourse(c, progressMap)) };
  }

  async getCourse(t: TenantContext, courseId: string) {
    const course = await this.assertCourseInOrg(t.org.id, courseId);
    const role = this.resolveLmsRole(t);
    if (role === 'student') {
      await this.assertStudentEnrolled(t.org.id, course.id, t.user.id, course.status);
    } else if (
      role === 'trainer' &&
      !hasPermission(t.membership.permissions, 'lms.course.manage') &&
      course.trainerId !== t.user.id
    ) {
      throw ApiError.denied('You can only view courses assigned to you.');
    }
    const progressMap = await this.getProgressMap(t.org.id, t.user.id);
    return { course: this.serializeCourse(course, progressMap) };
  }

  async createCourse(t: TenantContext, dto: CreateCourseDto) {
    let trainerId = t.user.id;
    let trainerName = t.user.name;

    if (dto.trainerId && dto.trainerId !== t.user.id) {
      const m = await this.prisma.membership.findUnique({
        where: { userId_organizationId: { userId: dto.trainerId, organizationId: t.org.id } },
        include: { user: true },
      });
      if (!m) throw ApiError.validation('Assigned trainer is not a member of this organization.');
      trainerId = m.userId;
      trainerName = m.user.name;
    }

    const created = await this.prisma.lmsCourse.create({
      data: {
        organizationId: t.org.id,
        title: dto.title.trim(),
        category: dto.category?.trim() || 'Operations',
        trainerId,
        trainerName,
        status: 'draft',
        enrolledStudents: 0,
        completionRate: 0,
        durationHours: dto.durationHours ?? 6,
        description: dto.description?.trim() || 'Structured cohort training module.',
        learningOutcomes: dto.learningOutcomes?.length
          ? dto.learningOutcomes
          : ['Apply core operational best practices'],
      },
      include: { lessons: true },
    });

    await this.audit.logTenant(t, 'lms.course.created', created.title, { courseId: created.id });
    return { course: this.serializeCourse(created) };
  }

  async updateCourse(t: TenantContext, courseId: string, dto: UpdateCourseDto) {
    const existing = await this.assertCourseInOrg(t.org.id, courseId);
    let trainerId = existing.trainerId;
    let trainerName = existing.trainerName;
    if (dto.trainerId && dto.trainerId !== existing.trainerId) {
      const m = await this.prisma.membership.findUnique({
        where: { userId_organizationId: { userId: dto.trainerId, organizationId: t.org.id } },
        include: { user: true },
      });
      if (!m) throw ApiError.validation('Assigned trainer is not a member of this organization.');
      trainerId = m.userId;
      trainerName = m.user.name;
    }

    const updated = await this.prisma.lmsCourse.update({
      where: { id: existing.id },
      data: {
        title: dto.title?.trim(),
        category: dto.category?.trim(),
        description: dto.description?.trim(),
        durationHours: dto.durationHours,
        learningOutcomes: dto.learningOutcomes,
        trainerId,
        trainerName,
        status: dto.status,
      },
      include: { lessons: { orderBy: { orderIndex: 'asc' } } },
    });

    await this.audit.logTenant(t, 'lms.course.updated', updated.title, { courseId: updated.id });
    return { course: this.serializeCourse(updated) };
  }

  async publishCourse(t: TenantContext, courseId: string) {
    const existing = await this.assertCourseInOrg(t.org.id, courseId);
    if (existing.status === 'archived') {
      throw ApiError.validation('Archived courses cannot be published directly.');
    }
    const updated = await this.prisma.lmsCourse.update({
      where: { id: existing.id },
      data: { status: 'published' },
      include: { lessons: { orderBy: { orderIndex: 'asc' } } },
    });
    await this.audit.logTenant(t, 'lms.course.published', updated.title, { courseId: updated.id });
    return { course: this.serializeCourse(updated) };
  }

  async unpublishCourse(t: TenantContext, courseId: string) {
    const existing = await this.assertCourseInOrg(t.org.id, courseId);
    const updated = await this.prisma.lmsCourse.update({
      where: { id: existing.id },
      data: { status: 'draft' },
      include: { lessons: { orderBy: { orderIndex: 'asc' } } },
    });
    await this.audit.logTenant(t, 'lms.course.unpublished', updated.title, { courseId: updated.id });
    return { course: this.serializeCourse(updated) };
  }

  async deleteCourse(t: TenantContext, courseId: string) {
    const existing = await this.assertCourseInOrg(t.org.id, courseId);
    await this.prisma.lmsCourse.delete({ where: { id: existing.id } });
    await this.audit.logTenant(t, 'lms.course.deleted', existing.title, { courseId: existing.id });
    return { deleted: true };
  }

  // ---------------- LESSONS ----------------

  async getLesson(t: TenantContext, lessonId: string) {
    const lesson = await this.prisma.lmsLesson.findFirst({
      where: { id: lessonId, organizationId: t.org.id },
      include: { course: { include: { lessons: { orderBy: { orderIndex: 'asc' } } } } },
    });
    if (!lesson) throw ApiError.notFound('Lesson not found.');

    const role = this.resolveLmsRole(t);
    if (role === 'student') {
      await this.assertStudentEnrolled(t.org.id, lesson.courseId, t.user.id, lesson.course.status);
    }

    const progressMap = await this.getProgressMap(t.org.id, t.user.id);
    return {
      course: this.serializeCourse(lesson.course, progressMap),
      lesson: this.serializeLesson(lesson, progressMap.get(lesson.id)),
    };
  }

  async createLesson(t: TenantContext, courseId: string, dto: CreateLessonDto) {
    const course = await this.assertCourseInOrg(t.org.id, courseId);
    const maxOrder = course.lessons.reduce((m, l) => Math.max(m, l.orderIndex), -1);

    const created = await this.prisma.lmsLesson.create({
      data: {
        organizationId: t.org.id,
        courseId: course.id,
        moduleTitle: dto.moduleTitle.trim(),
        title: dto.title.trim(),
        type: dto.type ?? 'recorded_video',
        durationMinutes: dto.durationMinutes ?? 15,
        orderIndex: maxOrder + 1,
        transcriptSnippet: dto.transcriptSnippet,
        resources: (dto.resources ?? []) as any,
      },
    });
    return { lesson: this.serializeLesson(created) };
  }

  async updateLesson(t: TenantContext, lessonId: string, dto: UpdateLessonDto) {
    const existing = await this.prisma.lmsLesson.findFirst({
      where: { id: lessonId, organizationId: t.org.id },
    });
    if (!existing) throw ApiError.notFound('Lesson not found.');

    const updated = await this.prisma.lmsLesson.update({
      where: { id: existing.id },
      data: {
        moduleTitle: dto.moduleTitle?.trim(),
        title: dto.title?.trim(),
        type: dto.type,
        durationMinutes: dto.durationMinutes,
        transcriptSnippet: dto.transcriptSnippet,
        resources: dto.resources as any,
      },
    });
    return { lesson: this.serializeLesson(updated) };
  }

  async reorderLessons(t: TenantContext, courseId: string, dto: ReorderLessonsDto) {
    const course = await this.assertCourseInOrg(t.org.id, courseId);
    const validIds = new Set(course.lessons.map((l) => l.id));
    for (const id of dto.lessonIds) {
      if (!validIds.has(id)) throw ApiError.validation(`Lesson ${id} does not belong to this course.`);
    }
    await Promise.all(
      dto.lessonIds.map((id, idx) =>
        this.prisma.lmsLesson.update({ where: { id }, data: { orderIndex: idx } }),
      ),
    );
    const updatedLessons = await this.prisma.lmsLesson.findMany({
      where: { courseId: course.id, organizationId: t.org.id },
      orderBy: { orderIndex: 'asc' },
    });
    return { items: updatedLessons.map((l) => this.serializeLesson(l)) };
  }

  async deleteLesson(t: TenantContext, lessonId: string) {
    const existing = await this.prisma.lmsLesson.findFirst({
      where: { id: lessonId, organizationId: t.org.id },
    });
    if (!existing) throw ApiError.notFound('Lesson not found.');
    await this.prisma.lmsLesson.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  async updateLessonProgress(t: TenantContext, lessonId: string, dto: UpdateLessonProgressDto) {
    const lesson = await this.prisma.lmsLesson.findFirst({
      where: { id: lessonId, organizationId: t.org.id },
      include: { course: { include: { lessons: true } } },
    });
    if (!lesson) throw ApiError.notFound('Lesson not found.');

    const role = this.resolveLmsRole(t);
    if (role === 'student') {
      await this.assertStudentEnrolled(t.org.id, lesson.courseId, t.user.id, lesson.course.status);
    }

    const completed = dto.completed ?? (dto.progressPercent !== undefined ? dto.progressPercent >= 100 : true);
    const progressPercent = dto.progressPercent ?? (completed ? 100 : 0);

    const progress = await this.prisma.lmsLessonProgress.upsert({
      where: { lessonId_userId: { lessonId: lesson.id, userId: t.user.id } },
      update: { completed, progressPercent },
      create: {
        organizationId: t.org.id,
        lessonId: lesson.id,
        userId: t.user.id,
        completed,
        progressPercent,
      },
    });

    // Recompute student's completion across all lessons of this course
    const totalLessons = lesson.course.lessons.length;
    let courseCompletionRate = 0;
    if (totalLessons > 0) {
      const completedCount = await this.prisma.lmsLessonProgress.count({
        where: {
          organizationId: t.org.id,
          userId: t.user.id,
          lessonId: { in: lesson.course.lessons.map((l) => l.id) },
          completed: true,
        },
      });
      courseCompletionRate = Math.round((completedCount / totalLessons) * 100);
      if (completedCount === totalLessons) {
        await this.prisma.lmsEnrollment.updateMany({
          where: { courseId: lesson.courseId, userId: t.user.id, status: 'active' },
          data: { status: 'completed', completedAt: new Date() },
        });
        await this.ensureIssuedCertificate(t.org.id, lesson.courseId, lesson.course.title, t.user.id, t.user.name);
      }
    }

    return {
      lesson: this.serializeLesson(lesson, { completed: progress.completed, progressPercent: progress.progressPercent }),
      courseCompletionRate,
    };
  }

  private async ensureIssuedCertificate(
    organizationId: string,
    courseId: string,
    courseTitle: string,
    userId: string,
    studentName: string,
  ) {
    const existing = await this.prisma.lmsCertificate.findFirst({
      where: { organizationId, courseId, userId },
    });
    const code = await this.generateUniqueCredentialCode(organizationId);
    if (existing) {
      if (existing.status !== 'issued') {
        return this.prisma.lmsCertificate.update({
          where: { id: existing.id },
          data: { status: 'issued', issuedAt: new Date(), credentialCode: code },
        });
      }
      return existing;
    }
    return this.prisma.lmsCertificate.create({
      data: {
        organizationId,
        courseId,
        userId,
        studentName,
        courseTitle,
        issuedAt: new Date(),
        credentialCode: code,
        status: 'issued',
      },
    });
  }

  private async generateUniqueCredentialCode(organizationId: string): Promise<string> {
    const year = new Date().getFullYear();
    for (let i = 0; i < 5; i++) {
      const suffix = randomBytes(2).toString('hex').toUpperCase();
      const code = `CERT-${year}-${suffix}`;
      const clash = await this.prisma.lmsCertificate.findFirst({
        where: { organizationId, credentialCode: code },
      });
      if (!clash) return code;
    }
    return `CERT-${year}-${Date.now().toString(36).toUpperCase()}`;
  }

  // ---------------- BATCHES & ENROLLMENTS ----------------

  async listBatches(t: TenantContext) {
    const role = this.resolveLmsRole(t);
    const where: any = { organizationId: t.org.id };
    if (role === 'student') {
      where.enrollments = { some: { userId: t.user.id, status: { in: ['active', 'completed'] } } };
    } else if (role === 'trainer' && !hasPermission(t.membership.permissions, 'lms.course.manage')) {
      where.OR = [{ trainerId: t.user.id }, { course: { trainerId: t.user.id } }];
    }
    const batches = await this.prisma.lmsBatch.findMany({ where, orderBy: { startDate: 'asc' } });
    return { items: batches.map((b) => this.serializeBatch(b)) };
  }

  async createBatch(t: TenantContext, dto: CreateBatchDto) {
    const course = await this.assertCourseInOrg(t.org.id, dto.courseId);
    const startDate = parseDate(dto.startDate);
    const endDate = parseDate(dto.endDate);
    if (!startDate || !endDate || endDate <= startDate) {
      throw ApiError.validation('Batch endDate must be after startDate.');
    }

    const batch = await this.prisma.lmsBatch.create({
      data: {
        organizationId: t.org.id,
        courseId: course.id,
        name: dto.name.trim(),
        courseTitle: course.title,
        trainerId: course.trainerId,
        trainerName: course.trainerName,
        startDate,
        endDate,
        capacity: dto.capacity ?? 50,
        studentCount: 0,
        status: dto.status ?? 'upcoming',
      },
    });
    await this.audit.logTenant(t, 'lms.batch.created', batch.name, { batchId: batch.id });
    return { batch: this.serializeBatch(batch) };
  }

  async updateBatch(t: TenantContext, batchId: string, dto: UpdateBatchDto) {
    const existing = await this.prisma.lmsBatch.findFirst({ where: { id: batchId, organizationId: t.org.id } });
    if (!existing) throw ApiError.notFound('Batch not found.');
    const updated = await this.prisma.lmsBatch.update({
      where: { id: existing.id },
      data: {
        name: dto.name?.trim(),
        startDate: dto.startDate ? parseDate(dto.startDate) : undefined,
        endDate: dto.endDate ? parseDate(dto.endDate) : undefined,
        capacity: dto.capacity,
        status: dto.status,
      },
    });
    return { batch: this.serializeBatch(updated) };
  }

  async listEnrollments(t: TenantContext, courseId?: string, batchId?: string) {
    const items = await this.prisma.lmsEnrollment.findMany({
      where: {
        organizationId: t.org.id,
        ...(courseId ? { courseId } : {}),
        ...(batchId ? { batchId } : {}),
      },
      include: { course: { select: { title: true } }, batch: { select: { name: true } } },
      orderBy: { enrolledAt: 'desc' },
    });
    return {
      items: items.map((e) =>
        stripNull({
          id: e.id,
          organizationId: e.organizationId,
          courseId: e.courseId,
          courseTitle: e.course.title,
          batchId: e.batchId ?? undefined,
          batchName: e.batch?.name ?? undefined,
          userId: e.userId,
          studentName: e.studentName,
          studentEmail: e.studentEmail,
          status: e.status,
          enrolledAt: iso(e.enrolledAt)!,
          completedAt: iso(e.completedAt),
        }),
      ),
    };
  }

  async createEnrollment(t: TenantContext, dto: CreateEnrollmentDto) {
    const course = await this.assertCourseInOrg(t.org.id, dto.courseId);
    if (!dto.userId && !dto.email) {
      throw ApiError.validation('Either userId or email is required.');
    }

    const membership = await this.prisma.membership.findFirst({
      where: {
        organizationId: t.org.id,
        status: 'active',
        user: dto.userId ? { id: dto.userId } : { email: dto.email!.toLowerCase() },
      },
      include: { user: true },
    });
    if (!membership) {
      throw ApiError.validation('Student must be an active member of this organization.');
    }

    let batch: any = null;
    if (dto.batchId) {
      batch = await this.prisma.lmsBatch.findFirst({ where: { id: dto.batchId, organizationId: t.org.id } });
      if (!batch) throw ApiError.notFound('Batch not found.');
      if (batch.studentCount >= batch.capacity) {
        throw ApiError.validation('Batch has reached its maximum capacity.');
      }
    }

    const existing = await this.prisma.lmsEnrollment.findUnique({
      where: { courseId_userId: { courseId: course.id, userId: membership.userId } },
    });
    if (existing && existing.status !== 'dropped') {
      throw ApiError.validation('Student is already enrolled in this course.');
    }

    const enrollment = await this.prisma.lmsEnrollment.upsert({
      where: { courseId_userId: { courseId: course.id, userId: membership.userId } },
      update: { batchId: batch?.id ?? null, status: 'active', completedAt: null },
      create: {
        organizationId: t.org.id,
        courseId: course.id,
        batchId: batch?.id ?? null,
        userId: membership.userId,
        studentName: membership.user.name,
        studentEmail: membership.user.email,
        status: 'active',
      },
    });

    await this.prisma.lmsCourse.update({
      where: { id: course.id },
      data: { enrolledStudents: { increment: 1 } },
    });
    if (batch) {
      await this.prisma.lmsBatch.update({
        where: { id: batch.id },
        data: { studentCount: { increment: 1 } },
      });
    }

    await this.audit.logTenant(t, 'lms.enrollment.created', `${membership.user.name} -> ${course.title}`, {
      enrollmentId: enrollment.id,
    });
    return { enrollment };
  }

  async deleteEnrollment(t: TenantContext, enrollmentId: string) {
    const existing = await this.prisma.lmsEnrollment.findFirst({
      where: { id: enrollmentId, organizationId: t.org.id },
    });
    if (!existing) throw ApiError.notFound('Enrollment not found.');
    await this.prisma.lmsEnrollment.delete({ where: { id: existing.id } });
    await this.prisma.lmsCourse.updateMany({
      where: { id: existing.courseId, enrolledStudents: { gt: 0 } },
      data: { enrolledStudents: { decrement: 1 } },
    });
    if (existing.batchId) {
      await this.prisma.lmsBatch.updateMany({
        where: { id: existing.batchId, studentCount: { gt: 0 } },
        data: { studentCount: { decrement: 1 } },
      });
    }
    return { deleted: true };
  }

  // ---------------- ASSESSMENTS & SUBMISSIONS ----------------

  async listAssessments(t: TenantContext) {
    const role = this.resolveLmsRole(t);
    const where: any = { organizationId: t.org.id };
    if (role === 'student') {
      where.course = {
        status: 'published',
        enrollments: { some: { userId: t.user.id, status: { in: ['active', 'completed'] } } },
      };
    } else if (role === 'trainer' && !hasPermission(t.membership.permissions, 'lms.course.manage')) {
      where.course = { trainerId: t.user.id };
    }

    const assessments = await this.prisma.lmsAssessment.findMany({
      where,
      include: {
        submissions:
          role === 'student'
            ? { where: { userId: t.user.id }, take: 1 }
            : { orderBy: { updatedAt: 'desc' }, take: 1 },
      },
      orderBy: { dueAt: 'asc' },
    });

    const includeAnswers = role !== 'student';
    return {
      items: assessments.map((a) => this.serializeAssessment(a, a.submissions[0] ?? null, includeAnswers)),
    };
  }

  async createAssessment(t: TenantContext, dto: CreateAssessmentDto) {
    const course = await this.assertCourseInOrg(t.org.id, dto.courseId);
    const dueAt = parseDate(dto.dueAt);
    if (!dueAt) throw ApiError.validation('Invalid dueAt date.');

    const created = await this.prisma.lmsAssessment.create({
      data: {
        organizationId: t.org.id,
        courseId: course.id,
        courseTitle: course.title,
        title: dto.title.trim(),
        kind: dto.kind,
        dueAt,
        durationMinutes: dto.durationMinutes,
        questions: dto.questions as any,
        rubric: dto.rubric as any,
      },
    });
    await this.audit.logTenant(t, 'lms.assessment.created', created.title, { assessmentId: created.id });
    return { assessment: this.serializeAssessment(created, null, true) };
  }

  async listAssessmentSubmissions(t: TenantContext, assessmentId: string) {
    const asmt = await this.prisma.lmsAssessment.findFirst({
      where: { id: assessmentId, organizationId: t.org.id },
    });
    if (!asmt) throw ApiError.notFound('Assessment not found.');
    const submissions = await this.prisma.lmsAssessmentSubmission.findMany({
      where: { assessmentId: asmt.id, organizationId: t.org.id },
      orderBy: { updatedAt: 'desc' },
    });
    return { items: submissions };
  }

  async submitOrGradeAssessment(t: TenantContext, assessmentId: string, dto: SubmitOrGradeAssessmentDto) {
    const asmt = await this.prisma.lmsAssessment.findFirst({
      where: { id: assessmentId, organizationId: t.org.id },
      include: { course: true },
    });
    if (!asmt) throw ApiError.notFound('Assessment not found.');

    const role = this.resolveLmsRole(t);
    const canGrade = hasPermission(t.membership.permissions, 'lms.assessment.grade');

    // Trainer/Admin grading path (no student answers/file submitted)
    if (canGrade && dto.answers === undefined && dto.submissionFile === undefined) {
      let targetUserId = dto.studentId;
      let targetName = 'Student';
      if (!targetUserId) {
        const pending = await this.prisma.lmsAssessmentSubmission.findFirst({
          where: { assessmentId: asmt.id, organizationId: t.org.id, status: 'submitted' },
          orderBy: { submittedAt: 'desc' },
        });
        if (pending) {
          targetUserId = pending.userId;
          targetName = pending.studentName;
        } else {
          targetUserId = t.user.id;
          targetName = t.user.name;
        }
      } else {
        const m = await this.prisma.membership.findUnique({
          where: { userId_organizationId: { userId: targetUserId, organizationId: t.org.id } },
          include: { user: true },
        });
        if (!m) throw ApiError.validation('Student not found in organization.');
        targetName = m.user.name;
      }

      const submission = await this.prisma.lmsAssessmentSubmission.upsert({
        where: { assessmentId_userId: { assessmentId: asmt.id, userId: targetUserId } },
        update: {
          status: 'graded',
          scorePercent: dto.scorePercent ?? 88,
          feedback: dto.feedback ?? 'Recorded attempt verified and scored.',
          gradedAt: new Date(),
          gradedById: t.user.id,
        },
        create: {
          organizationId: t.org.id,
          assessmentId: asmt.id,
          userId: targetUserId,
          studentName: targetName,
          status: 'graded',
          scorePercent: dto.scorePercent ?? 88,
          feedback: dto.feedback ?? 'Recorded attempt verified and scored.',
          submittedAt: new Date(),
          gradedAt: new Date(),
          gradedById: t.user.id,
        },
      });
      await this.audit.logTenant(t, 'lms.assessment.graded', asmt.title, {
        assessmentId: asmt.id,
        studentId: targetUserId,
        scorePercent: submission.scorePercent ?? 0,
      });
      return { assessment: this.serializeAssessment(asmt, submission, true) };
    }

    // Student submission path
    if (role === 'student') {
      await this.assertStudentEnrolled(t.org.id, asmt.courseId, t.user.id, asmt.course.status);
    }

    let status = 'submitted';
    let scorePercent: number | null = null;
    let feedback: string | null = null;
    let gradedAt: Date | null = null;

    if (asmt.kind === 'quiz' && dto.answers && Array.isArray(asmt.questions)) {
      const qs = asmt.questions as Array<{ id: string; correctAnswer?: string }>;
      const gradable = qs.filter((q) => typeof q.correctAnswer === 'string');
      if (gradable.length > 0) {
        const correct = gradable.filter((q) => dto.answers![q.id] === q.correctAnswer).length;
        scorePercent = Math.round((correct / gradable.length) * 100);
        status = 'graded';
        gradedAt = new Date();
        feedback = `Auto-graded: ${correct}/${gradable.length} correct.`;
      }
    }

    const submission = await this.prisma.lmsAssessmentSubmission.upsert({
      where: { assessmentId_userId: { assessmentId: asmt.id, userId: t.user.id } },
      update: {
        status,
        answers: dto.answers as any,
        submissionFile: dto.submissionFile as any,
        scorePercent,
        feedback,
        submittedAt: new Date(),
        gradedAt,
      },
      create: {
        organizationId: t.org.id,
        assessmentId: asmt.id,
        userId: t.user.id,
        studentName: t.user.name,
        status,
        answers: dto.answers as any,
        submissionFile: dto.submissionFile as any,
        scorePercent,
        feedback,
        submittedAt: new Date(),
        gradedAt,
      },
    });

    return { assessment: this.serializeAssessment(asmt, submission, role !== 'student') };
  }

  async gradeAssessment(t: TenantContext, assessmentId: string, dto: GradeAssessmentDto) {
    const asmt = await this.prisma.lmsAssessment.findFirst({
      where: { id: assessmentId, organizationId: t.org.id },
    });
    if (!asmt) throw ApiError.notFound('Assessment not found.');

    let submission: any = null;
    if (dto.submissionId) {
      submission = await this.prisma.lmsAssessmentSubmission.findFirst({
        where: { id: dto.submissionId, assessmentId: asmt.id, organizationId: t.org.id },
      });
      if (!submission) throw ApiError.notFound('Submission not found.');
      submission = await this.prisma.lmsAssessmentSubmission.update({
        where: { id: submission.id },
        data: {
          status: 'graded',
          scorePercent: dto.scorePercent,
          feedback: dto.feedback ?? 'Graded by trainer.',
          gradedAt: new Date(),
          gradedById: t.user.id,
        },
      });
    } else if (dto.studentId) {
      const m = await this.prisma.membership.findUnique({
        where: { userId_organizationId: { userId: dto.studentId, organizationId: t.org.id } },
        include: { user: true },
      });
      if (!m) throw ApiError.validation('Student not found in organization.');
      submission = await this.prisma.lmsAssessmentSubmission.upsert({
        where: { assessmentId_userId: { assessmentId: asmt.id, userId: m.userId } },
        update: {
          status: 'graded',
          scorePercent: dto.scorePercent,
          feedback: dto.feedback ?? 'Graded by trainer.',
          gradedAt: new Date(),
          gradedById: t.user.id,
        },
        create: {
          organizationId: t.org.id,
          assessmentId: asmt.id,
          userId: m.userId,
          studentName: m.user.name,
          status: 'graded',
          scorePercent: dto.scorePercent,
          feedback: dto.feedback ?? 'Graded by trainer.',
          submittedAt: new Date(),
          gradedAt: new Date(),
          gradedById: t.user.id,
        },
      });
    } else {
      throw ApiError.validation('Provide submissionId or studentId.');
    }

    await this.audit.logTenant(t, 'lms.assessment.graded', asmt.title, {
      assessmentId: asmt.id,
      submissionId: submission.id,
      scorePercent: dto.scorePercent,
    });
    return { assessment: this.serializeAssessment(asmt, submission, true), submission };
  }

  // ---------------- CERTIFICATES ----------------

  async listCertificates(t: TenantContext) {
    const role = this.resolveLmsRole(t);
    const where: any = { organizationId: t.org.id };
    if (role === 'student') {
      where.userId = t.user.id;
    }
    const items = await this.prisma.lmsCertificate.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return { items: items.map((c) => this.serializeCertificate(c)) };
  }

  async issueCertificate(t: TenantContext, dto: IssueCertificateDto) {
    const course = await this.assertCourseInOrg(t.org.id, dto.courseId);
    const m = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId: dto.userId, organizationId: t.org.id } },
      include: { user: true },
    });
    if (!m) throw ApiError.validation('Student is not a member of this organization.');

    const cert = await this.ensureIssuedCertificate(t.org.id, course.id, course.title, m.userId, m.user.name);
    await this.audit.logTenant(t, 'lms.certificate.issued', `${m.user.name} - ${course.title}`, {
      certificateId: cert.id,
      credentialCode: cert.credentialCode,
    });
    return { certificate: this.serializeCertificate(cert) };
  }

  async verifyCertificate(t: TenantContext, code: string) {
    const cert = await this.prisma.lmsCertificate.findFirst({
      where: { organizationId: t.org.id, credentialCode: code, status: 'issued' },
    });
    if (!cert) return { valid: false };
    return { valid: true, certificate: this.serializeCertificate(cert) };
  }

  // ---------------- ANNOUNCEMENTS ----------------

  async listAnnouncements(t: TenantContext) {
    const role = this.resolveLmsRole(t);
    const where: any = { organizationId: t.org.id };
    if (role === 'student') {
      where.OR = [
        { courseId: null },
        { course: { enrollments: { some: { userId: t.user.id, status: { in: ['active', 'completed'] } } } } },
      ];
    }
    const items = await this.prisma.lmsAnnouncement.findMany({
      where,
      orderBy: { publishedAt: 'desc' },
    });
    return { items: items.map((a) => this.serializeAnnouncement(a)) };
  }

  async createAnnouncement(t: TenantContext, dto: CreateAnnouncementDto) {
    let courseTitle = 'All Courses';
    if (dto.courseId) {
      const course = await this.assertCourseInOrg(t.org.id, dto.courseId);
      courseTitle = course.title;
    }
    if (dto.batchId) {
      const batch = await this.prisma.lmsBatch.findFirst({ where: { id: dto.batchId, organizationId: t.org.id } });
      if (!batch) throw ApiError.notFound('Batch not found.');
    }

    const created = await this.prisma.lmsAnnouncement.create({
      data: {
        organizationId: t.org.id,
        courseId: dto.courseId ?? null,
        batchId: dto.batchId ?? null,
        title: dto.title.trim(),
        courseTitle,
        authorId: t.user.id,
        authorName: t.user.name,
        publishedAt: new Date(),
        body: dto.body.trim(),
      },
    });
    return { announcement: this.serializeAnnouncement(created) };
  }

  async deleteAnnouncement(t: TenantContext, id: string) {
    const existing = await this.prisma.lmsAnnouncement.findFirst({
      where: { id, organizationId: t.org.id },
    });
    if (!existing) throw ApiError.notFound('Announcement not found.');
    await this.prisma.lmsAnnouncement.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  // ---------------- DIRECTORIES, REPORTS & SETTINGS ----------------

  async listStudents(t: TenantContext) {
    const members = await this.prisma.membership.findMany({
      where: { organizationId: t.org.id, status: 'active', lmsRole: 'student' },
      include: { user: true },
    });
    const enrollments = await this.prisma.lmsEnrollment.findMany({
      where: { organizationId: t.org.id },
    });
    const byUser = new Map<string, number>();
    for (const e of enrollments) byUser.set(e.userId, (byUser.get(e.userId) ?? 0) + 1);

    return {
      items: members.map((m) => ({
        id: m.userId,
        name: m.user.name,
        email: m.user.email,
        department: m.department,
        enrolledCourses: byUser.get(m.userId) ?? 0,
        status: m.status,
      })),
    };
  }

  async listTrainers(t: TenantContext) {
    const members = await this.prisma.membership.findMany({
      where: { organizationId: t.org.id, status: 'active', lmsRole: 'trainer' },
      include: { user: true },
    });
    const courses = await this.prisma.lmsCourse.findMany({ where: { organizationId: t.org.id } });
    const countByTrainer = new Map<string, number>();
    for (const c of courses) countByTrainer.set(c.trainerId, (countByTrainer.get(c.trainerId) ?? 0) + 1);

    return {
      items: members.map((m) => ({
        id: m.userId,
        name: m.user.name,
        email: m.user.email,
        department: m.department,
        assignedCourses: countByTrainer.get(m.userId) ?? 0,
        status: m.status,
      })),
    };
  }

  async getReports(t: TenantContext) {
    const [courses, batches, enrollments, pendingReviews] = await Promise.all([
      this.prisma.lmsCourse.findMany({ where: { organizationId: t.org.id } }),
      this.prisma.lmsBatch.findMany({ where: { organizationId: t.org.id } }),
      this.prisma.lmsEnrollment.count({ where: { organizationId: t.org.id } }),
      this.prisma.lmsAssessmentSubmission.count({ where: { organizationId: t.org.id, status: 'submitted' } }),
    ]);
    const publishedCourses = courses.filter((c) => c.status === 'published');
    const avgCompletionRate = publishedCourses.length
      ? Math.round(publishedCourses.reduce((s, c) => s + c.completionRate, 0) / publishedCourses.length)
      : 0;

    return {
      totalEnrollments: enrollments,
      publishedCourses: publishedCourses.length,
      pendingApprovals: courses.filter((c) => c.status === 'pending_approval').length,
      activeBatches: batches.filter((b) => b.status === 'active').length,
      avgCompletionRate,
      pendingReviews,
      courseBreakdown: publishedCourses.map((c) => ({
        id: c.id,
        title: c.title,
        enrolledStudents: c.enrolledStudents,
        completionRate: c.completionRate,
      })),
    };
  }

  async getSettings(t: TenantContext) {
    const settings = await this.prisma.lmsSettings.upsert({
      where: { organizationId: t.org.id },
      update: {},
      create: { organizationId: t.org.id },
    });
    return { settings };
  }

  async updateSettings(t: TenantContext, dto: UpdateLmsSettingsDto) {
    const settings = await this.prisma.lmsSettings.upsert({
      where: { organizationId: t.org.id },
      update: {
        allowSelfEnrollment: dto.allowSelfEnrollment,
        requireApprovalToPublish: dto.requireApprovalToPublish,
        certificatePassPercent: dto.certificatePassPercent,
      },
      create: {
        organizationId: t.org.id,
        allowSelfEnrollment: dto.allowSelfEnrollment ?? false,
        requireApprovalToPublish: dto.requireApprovalToPublish ?? true,
        certificatePassPercent: dto.certificatePassPercent ?? 70,
      },
    });
    return { settings };
  }
}
