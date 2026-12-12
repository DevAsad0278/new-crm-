import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext } from '../common/decorators';
import { TenantGuard } from '../common/tenant.guard';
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
import { LmsService } from './lms.service';

@Controller('organizations/:org/lms')
@UseGuards(TenantGuard)
@RequireModule('lms')
@Perm('lms.course.read')
export class LmsController {
  constructor(private readonly lms: LmsService) {}

  // Courses
  @Get('courses')
  listCourses(@Tenant() t: TenantContext) {
    return this.lms.listCourses(t);
  }

  @Post('courses')
  @Perm('lms.course.manage')
  createCourse(@Tenant() t: TenantContext, @Body() dto: CreateCourseDto) {
    return this.lms.createCourse(t, dto);
  }

  @Get('courses/:id')
  getCourse(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.getCourse(t, id);
  }

  @Patch('courses/:id')
  @Perm('lms.course.manage')
  updateCourse(@Tenant() t: TenantContext, @Param('id') id: string, @Body() dto: UpdateCourseDto) {
    return this.lms.updateCourse(t, id, dto);
  }

  @Post('courses/:id/publish')
  @Perm('lms.course.publish')
  publishCourse(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.publishCourse(t, id);
  }

  @Post('courses/:id/unpublish')
  @Perm('lms.course.publish')
  unpublishCourse(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.unpublishCourse(t, id);
  }

  @Delete('courses/:id')
  @Perm('lms.course.manage')
  deleteCourse(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.deleteCourse(t, id);
  }

  // Lessons
  @Get('lessons/:id')
  getLesson(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.getLesson(t, id);
  }

  @Post('courses/:courseId/lessons')
  @Perm('lms.course.manage')
  createLesson(@Tenant() t: TenantContext, @Param('courseId') courseId: string, @Body() dto: CreateLessonDto) {
    return this.lms.createLesson(t, courseId, dto);
  }

  @Post('courses/:courseId/lessons/reorder')
  @Perm('lms.course.manage')
  reorderLessons(@Tenant() t: TenantContext, @Param('courseId') courseId: string, @Body() dto: ReorderLessonsDto) {
    return this.lms.reorderLessons(t, courseId, dto);
  }

  @Patch('lessons/:id')
  @Perm('lms.course.manage')
  updateLesson(@Tenant() t: TenantContext, @Param('id') id: string, @Body() dto: UpdateLessonDto) {
    return this.lms.updateLesson(t, id, dto);
  }

  @Delete('lessons/:id')
  @Perm('lms.course.manage')
  deleteLesson(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.deleteLesson(t, id);
  }

  @Post('lessons/:id/progress')
  updateLessonProgress(@Tenant() t: TenantContext, @Param('id') id: string, @Body() dto: UpdateLessonProgressDto) {
    return this.lms.updateLessonProgress(t, id, dto);
  }

  // Batches & Enrollments
  @Get('batches')
  listBatches(@Tenant() t: TenantContext) {
    return this.lms.listBatches(t);
  }

  @Post('batches')
  @Perm('lms.course.manage')
  createBatch(@Tenant() t: TenantContext, @Body() dto: CreateBatchDto) {
    return this.lms.createBatch(t, dto);
  }

  @Patch('batches/:id')
  @Perm('lms.course.manage')
  updateBatch(@Tenant() t: TenantContext, @Param('id') id: string, @Body() dto: UpdateBatchDto) {
    return this.lms.updateBatch(t, id, dto);
  }

  @Get('enrollments')
  @Perm('lms.course.manage', 'lms.assessment.grade')
  listEnrollments(@Tenant() t: TenantContext, @Query('courseId') courseId?: string, @Query('batchId') batchId?: string) {
    return this.lms.listEnrollments(t, courseId, batchId);
  }

  @Post('enrollments')
  @Perm('lms.course.manage')
  createEnrollment(@Tenant() t: TenantContext, @Body() dto: CreateEnrollmentDto) {
    return this.lms.createEnrollment(t, dto);
  }

  @Delete('enrollments/:id')
  @Perm('lms.course.manage')
  deleteEnrollment(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.deleteEnrollment(t, id);
  }

  // Assessments & Submissions
  @Get('assessments')
  listAssessments(@Tenant() t: TenantContext) {
    return this.lms.listAssessments(t);
  }

  @Post('assessments')
  @Perm('lms.course.manage', 'lms.assessment.grade')
  createAssessment(@Tenant() t: TenantContext, @Body() dto: CreateAssessmentDto) {
    return this.lms.createAssessment(t, dto);
  }

  @Get('assessments/:id/submissions')
  @Perm('lms.assessment.grade')
  listSubmissions(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.listAssessmentSubmissions(t, id);
  }

  @Post('assessments/:id')
  submitOrGradeAssessment(@Tenant() t: TenantContext, @Param('id') id: string, @Body() dto: SubmitOrGradeAssessmentDto) {
    return this.lms.submitOrGradeAssessment(t, id, dto);
  }

  @Post('assessments/:id/grade')
  @Perm('lms.assessment.grade')
  gradeAssessment(@Tenant() t: TenantContext, @Param('id') id: string, @Body() dto: GradeAssessmentDto) {
    return this.lms.gradeAssessment(t, id, dto);
  }

  // Certificates
  @Get('certificates')
  listCertificates(@Tenant() t: TenantContext) {
    return this.lms.listCertificates(t);
  }

  @Post('certificates/issue')
  @Perm('lms.course.manage', 'lms.assessment.grade')
  issueCertificate(@Tenant() t: TenantContext, @Body() dto: IssueCertificateDto) {
    return this.lms.issueCertificate(t, dto);
  }

  @Get('certificates/verify/:code')
  verifyCertificate(@Tenant() t: TenantContext, @Param('code') code: string) {
    return this.lms.verifyCertificate(t, code);
  }

  // Announcements
  @Get('announcements')
  listAnnouncements(@Tenant() t: TenantContext) {
    return this.lms.listAnnouncements(t);
  }

  @Post('announcements')
  @Perm('lms.course.manage', 'lms.assessment.grade')
  createAnnouncement(@Tenant() t: TenantContext, @Body() dto: CreateAnnouncementDto) {
    return this.lms.createAnnouncement(t, dto);
  }

  @Delete('announcements/:id')
  @Perm('lms.course.manage', 'lms.assessment.grade')
  deleteAnnouncement(@Tenant() t: TenantContext, @Param('id') id: string) {
    return this.lms.deleteAnnouncement(t, id);
  }

  // Directories, Reports & Settings
  @Get('students')
  @Perm('lms.course.manage', 'lms.assessment.grade')
  listStudents(@Tenant() t: TenantContext) {
    return this.lms.listStudents(t);
  }

  @Get('trainers')
  @Perm('lms.course.manage')
  listTrainers(@Tenant() t: TenantContext) {
    return this.lms.listTrainers(t);
  }

  @Get('reports')
  @Perm('lms.reports.read')
  getReports(@Tenant() t: TenantContext) {
    return this.lms.getReports(t);
  }

  @Get('settings')
  @Perm('lms.course.manage')
  getSettings(@Tenant() t: TenantContext) {
    return this.lms.getSettings(t);
  }

  @Patch('settings')
  @Perm('lms.course.manage')
  updateSettings(@Tenant() t: TenantContext, @Body() dto: UpdateLmsSettingsDto) {
    return this.lms.updateSettings(t, dto);
  }
}
