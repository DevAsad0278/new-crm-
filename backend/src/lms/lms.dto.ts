import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateCourseDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  durationHours?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  learningOutcomes?: string[];

  @IsOptional()
  @IsString()
  trainerId?: string;
}

export class UpdateCourseDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  durationHours?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  learningOutcomes?: string[];

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsIn(['draft', 'pending_approval', 'published', 'archived'])
  status?: string;
}

export class LessonResourceDto {
  @IsString()
  name!: string;

  @IsString()
  size!: string;

  @IsString()
  type!: string;
}

export class CreateLessonDto {
  @IsString()
  @MinLength(1)
  moduleTitle!: string;

  @IsString()
  @MinLength(2)
  title!: string;

  @IsOptional()
  @IsIn(['recorded_video', 'reading', 'lab'])
  type?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  transcriptSnippet?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonResourceDto)
  resources?: LessonResourceDto[];
}

export class UpdateLessonDto {
  @IsOptional()
  @IsString()
  moduleTitle?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsIn(['recorded_video', 'reading', 'lab'])
  type?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  transcriptSnippet?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonResourceDto)
  resources?: LessonResourceDto[];
}

export class ReorderLessonsDto {
  @IsArray()
  @IsString({ each: true })
  lessonIds!: string[];
}

export class UpdateLessonProgressDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  progressPercent?: number;

  @IsOptional()
  @IsBoolean()
  completed?: boolean;
}

export class CreateBatchDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  courseId!: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @IsIn(['active', 'upcoming', 'completed'])
  status?: string;
}

export class UpdateBatchDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @IsIn(['active', 'upcoming', 'completed'])
  status?: string;
}

export class CreateEnrollmentDto {
  @IsString()
  courseId!: string;

  @IsOptional()
  @IsString()
  batchId?: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  email?: string;
}

export class AssessmentQuestionDto {
  @IsString()
  id!: string;

  @IsString()
  prompt!: string;

  @IsArray()
  @IsString({ each: true })
  options!: string[];

  @IsOptional()
  @IsString()
  correctAnswer?: string;
}

export class RubricItemDto {
  @IsString()
  criterion!: string;

  @IsInt()
  @Min(1)
  maxPoints!: number;
}

export class CreateAssessmentDto {
  @IsString()
  courseId!: string;

  @IsString()
  @MinLength(2)
  title!: string;

  @IsIn(['quiz', 'assignment', 'presentation_test'])
  kind!: string;

  @IsDateString()
  dueAt!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssessmentQuestionDto)
  questions?: AssessmentQuestionDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RubricItemDto)
  rubric?: RubricItemDto[];
}

export class SubmitOrGradeAssessmentDto {
  @IsOptional()
  @IsObject()
  answers?: Record<string, string>;

  @IsOptional()
  @IsObject()
  submissionFile?: { name: string; sizeLabel?: string; url?: string };

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  scorePercent?: number;

  @IsOptional()
  @IsString()
  feedback?: string;

  @IsOptional()
  @IsString()
  studentId?: string;
}

export class GradeAssessmentDto {
  @IsOptional()
  @IsString()
  submissionId?: string;

  @IsOptional()
  @IsString()
  studentId?: string;

  @IsInt()
  @Min(0)
  @Max(100)
  scorePercent!: number;

  @IsOptional()
  @IsString()
  feedback?: string;
}

export class IssueCertificateDto {
  @IsString()
  courseId!: string;

  @IsString()
  userId!: string;
}

export class CreateAnnouncementDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsString()
  @MinLength(2)
  body!: string;

  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;
}

export class UpdateLmsSettingsDto {
  @IsOptional()
  @IsBoolean()
  allowSelfEnrollment?: boolean;

  @IsOptional()
  @IsBoolean()
  requireApprovalToPublish?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  certificatePassPercent?: number;
}
