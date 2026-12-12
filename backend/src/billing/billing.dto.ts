import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

const MODULE_KEYS = ['hr', 'payroll', 'crm', 'lms', 'recruitment', 'equipment', 'reception', 'staff_tasks', 'finance'] as const;

export class SubscriptionChangeDto {
  @IsString()
  planId!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsIn(MODULE_KEYS, { each: true })
  modules!: string[];

  @IsIn(['monthly', 'annual'])
  billingInterval!: 'monthly' | 'annual';

  @IsOptional()
  @IsString()
  note?: string;
}

export class AuditLogQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;

  @IsOptional()
  @IsString()
  action?: string;
}
