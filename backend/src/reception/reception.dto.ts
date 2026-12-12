import { IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class CheckInVisitorDto {
  @IsString()
  @MinLength(2)
  visitorName!: string;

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
  hostUserId?: string;

  @IsString()
  @MinLength(2)
  hostName!: string;

  @IsString()
  @MinLength(2)
  purpose!: string;

  @IsString()
  @MinLength(2)
  location!: string;

  @IsBoolean()
  policyAcknowledged!: boolean;
}

export class PreRegisterVisitorDto {
  @IsString()
  @MinLength(2)
  visitorName!: string;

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
  hostUserId?: string;

  @IsString()
  @MinLength(2)
  hostName!: string;

  @IsString()
  @MinLength(2)
  purpose!: string;

  @IsString()
  @MinLength(2)
  location!: string;

  @IsOptional()
  @IsString()
  expectedAt?: string;

  @IsOptional()
  @IsBoolean()
  policyAcknowledged?: boolean;
}

export class UpdateVisitorDto {
  @IsOptional()
  @IsIn(['expected', 'awaiting_approval', 'checked_in', 'checked_out', 'declined', 'no_show'])
  status?: string;

  @IsOptional()
  @IsString()
  purpose?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsBoolean()
  policyAcknowledged?: boolean;
}

export class CreateAppointmentDto {
  @IsString()
  @MinLength(2)
  visitorName!: string;

  @IsOptional()
  @IsString()
  company?: string;

  @IsOptional()
  @IsString()
  hostUserId?: string;

  @IsOptional()
  @IsString()
  hostName?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  purpose?: string;

  @IsString()
  scheduledAt!: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}

export class UpdateAppointmentDto {
  @IsOptional()
  @IsIn(['scheduled', 'confirmed', 'rescheduled', 'arrived', 'completed', 'cancelled', 'no_show'])
  status?: string;

  @IsOptional()
  @IsString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  purpose?: string;

  @IsOptional()
  @IsString()
  hostName?: string;
}

export class UpdateReceptionSettingsDto {
  @IsOptional()
  @IsBoolean()
  requirePolicyAcknowledgement?: boolean;

  @IsOptional()
  @IsBoolean()
  hideSensitivePurposeOnLobby?: boolean;

  @IsOptional()
  @IsBoolean()
  requireHostApproval?: boolean;

  @IsOptional()
  @IsString()
  badgePrefix?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  retentionDays?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  locations?: string[];
}
