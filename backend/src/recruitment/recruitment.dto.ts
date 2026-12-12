import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const JOB_STATUSES = ['draft', 'published', 'paused', 'closed'] as const;
export const EMPLOYMENT_TYPES = ['Full-time', 'Contract', 'Part-time'] as const;
export const CANDIDATE_STAGES = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'] as const;
export const FEEDBACK_RECOMMENDATIONS = ['Strong Hire', 'Hire', 'Hold', 'No Hire'] as const;
export const OFFER_STATUSES = ['pending', 'accepted', 'declined'] as const;
export const INTERVIEW_FORMATS = ['Video', 'On-site'] as const;
export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'rescheduled', 'cancelled'] as const;

export class CreateJobDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsIn(EMPLOYMENT_TYPES)
  employmentType?: string;

  @IsOptional()
  @IsString()
  hiringManager?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  openings?: number;

  @IsOptional()
  @IsIn(JOB_STATUSES)
  status?: string;
}

export class UpdateJobDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsIn(EMPLOYMENT_TYPES)
  employmentType?: string;

  @IsOptional()
  @IsString()
  hiringManager?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  openings?: number;

  @IsOptional()
  @IsIn(JOB_STATUSES)
  status?: string;
}

export class CreateCandidateDto {
  @IsString()
  @IsNotEmpty()
  jobId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  email!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsString()
  resumeFileName?: string;
}

export class OfferInputDto {
  @IsString()
  @IsNotEmpty()
  compensation!: string;

  @IsString()
  @IsNotEmpty()
  startDate!: string;

  @IsOptional()
  @IsIn(OFFER_STATUSES)
  status?: string;
}

export class UpdateCandidateDto {
  @IsOptional()
  @IsIn(CANDIDATE_STAGES)
  stage?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  resumeFileName?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => OfferInputDto)
  offer?: OfferInputDto;
}

export class CreateFeedbackDto {
  @IsNumber()
  @Min(1)
  @Max(5)
  score!: number;

  @IsIn(FEEDBACK_RECOMMENDATIONS)
  recommendation!: string;

  @IsString()
  @IsNotEmpty()
  notes!: string;
}

export class CreateInterviewDto {
  @IsString()
  @IsNotEmpty()
  candidateId!: string;

  @IsArray()
  @IsString({ each: true })
  panel!: string[];

  @IsString()
  @IsNotEmpty()
  scheduledAt!: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsIn(INTERVIEW_FORMATS)
  format?: string;
}

export class UpdateInterviewDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  panel?: string[];

  @IsOptional()
  @IsString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsIn(INTERVIEW_FORMATS)
  format?: string;

  @IsOptional()
  @IsIn(INTERVIEW_STATUSES)
  status?: string;
}

export class UpdateOfferDto {
  @IsOptional()
  @IsString()
  compensation?: string;

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsIn(OFFER_STATUSES)
  status?: string;
}
