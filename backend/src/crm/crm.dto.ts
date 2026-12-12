import { IsBoolean, IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export const LEAD_STAGES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'] as const;
export const LEAD_SOURCES = ['Inbound Web', 'Referral', 'Partner', 'Outbound', 'Event'] as const;
export const LEAD_PRIORITIES = ['low', 'medium', 'high'] as const;
export const ACTIVITY_TYPES = ['call', 'email', 'meeting', 'note', 'task'] as const;
export const ACTIVITY_STATUSES = ['overdue', 'due_today', 'upcoming', 'completed'] as const;

export class CreateLeadDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  company!: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsIn(LEAD_SOURCES)
  source?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsOptional()
  @IsIn(LEAD_PRIORITIES)
  priority?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  estimatedValue?: number;

  @IsOptional()
  @IsString()
  nextFollowUpAt?: string;
}

export class UpdateLeadDto {
  @IsOptional()
  @IsIn(LEAD_STAGES)
  stage?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsOptional()
  @IsIn(LEAD_PRIORITIES)
  priority?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  estimatedValue?: number;

  @IsOptional()
  @IsString()
  nextFollowUpAt?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  company?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsIn(LEAD_SOURCES)
  source?: string;
}

export class CreateContactDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsString()
  @IsNotEmpty()
  company!: string;

  @IsString()
  @IsNotEmpty()
  email!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class UpdateContactDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  company?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class CreateCompanyDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  industry?: string;

  @IsOptional()
  @IsString()
  website?: string;

  @IsOptional()
  @IsString()
  accountOwner?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  openDeals?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalPipelineValue?: number;
}

export class CreateActivityDto {
  @IsIn(ACTIVITY_TYPES)
  type!: string;

  @IsString()
  @IsNotEmpty()
  subject!: string;

  @IsOptional()
  @IsString()
  leadId?: string;

  @IsOptional()
  @IsString()
  leadName?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsOptional()
  @IsString()
  dueAt?: string;

  @IsOptional()
  @IsIn(ACTIVITY_STATUSES)
  status?: string;
}

export class UpdateActivityDto {
  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  dueAt?: string;

  @IsOptional()
  @IsIn(ACTIVITY_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  leadName?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;
}

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  subject!: string;

  @IsOptional()
  @IsString()
  leadId?: string;

  @IsOptional()
  @IsString()
  leadName?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsOptional()
  @IsString()
  dueAt?: string;

  @IsOptional()
  @IsIn(ACTIVITY_STATUSES)
  status?: string;
}

export class UpdateAutomationRuleDto {
  @IsBoolean()
  enabled!: boolean;
}
