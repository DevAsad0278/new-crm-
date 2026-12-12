import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const MODULE_KEYS = ['hr', 'payroll', 'crm', 'lms', 'recruitment', 'equipment', 'reception', 'staff_tasks', 'finance'] as const;
const ENTITLEMENT_STATUSES = ['active', 'trialing', 'past_due', 'suspended', 'expired', 'cancelled'] as const;
const INVOICE_STATUSES = ['paid', 'open', 'failed', 'void'] as const;

export class UpdateOrgStatusDto {
  @IsIn(['active', 'suspended'])
  status!: 'active' | 'suspended';

  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpdatePlanDto {
  @IsString()
  id!: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  monthlyBasePrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  annualBasePrice?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsArray()
  @IsIn(MODULE_KEYS, { each: true })
  includedModules?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  seatLimit?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  storageLimitGb?: number;

  @IsOptional()
  @IsBoolean()
  visible?: boolean;
}

export class CreatePlanDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @Min(0)
  monthlyBasePrice!: number;

  @IsNumber()
  @Min(0)
  annualBasePrice!: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsArray()
  @IsIn(MODULE_KEYS, { each: true })
  includedModules!: string[];

  @IsInt()
  @Min(1)
  seatLimit!: number;

  @IsInt()
  @Min(1)
  storageLimitGb!: number;

  @IsOptional()
  @IsBoolean()
  visible?: boolean;
}

export class ModuleEntitlementInputDto {
  @IsIn(MODULE_KEYS)
  module!: string;

  @IsIn(ENTITLEMENT_STATUSES)
  status!: string;

  @IsOptional()
  @IsString()
  expiresAt?: string;

  @IsOptional()
  @IsString()
  trialEndsAt?: string;

  @IsOptional()
  @IsObject()
  limits?: Record<string, number>;
}

export class UpsertOrgSubscriptionDto {
  @IsString()
  planId!: string;

  @IsIn(ENTITLEMENT_STATUSES)
  status!: string;

  @IsIn(['monthly', 'annual'])
  billingInterval!: 'monthly' | 'annual';

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ModuleEntitlementInputDto)
  modules!: ModuleEntitlementInputDto[];

  @IsString()
  currentPeriodEnd!: string;

  @IsInt()
  @Min(1)
  seatLimit!: number;

  @IsInt()
  @Min(1)
  storageLimitGb!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  studentLimit?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  monthlyTotal?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class RejectChangeRequestDto {
  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateInvoiceDto {
  @IsNumber()
  @Min(0)
  amount!: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  dueAt?: string;

  @IsString()
  description!: string;

  @IsOptional()
  @IsIn(INVOICE_STATUSES)
  status?: 'paid' | 'open' | 'failed' | 'void';
}

export class UpdateInvoiceStatusDto {
  @IsIn(INVOICE_STATUSES)
  status!: 'paid' | 'open' | 'failed' | 'void';
}

export class PlatformAuditQueryDto {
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
