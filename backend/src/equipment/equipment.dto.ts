import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';

export const ASSET_CATEGORIES = ['Laptop', 'Monitor', 'Audio/Video', 'Mobile Device', 'Network'] as const;
export const ASSET_STATUSES = ['available', 'assigned', 'maintenance', 'retired'] as const;
export const MAINTENANCE_STATUSES = ['scheduled', 'in_progress', 'completed'] as const;

export class CreateCategoryDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateAssetDto {
  @IsOptional()
  @IsString()
  assetTag?: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(2)
  category!: string;

  @IsOptional()
  @IsString()
  serialNumber?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  purchaseDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  purchaseValue?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  warrantyEndDate?: string;
}

export class UpdateAssetDto {
  @IsOptional()
  @IsIn(ASSET_STATUSES)
  status?: (typeof ASSET_STATUSES)[number];

  @IsOptional()
  @IsString()
  assigneeId?: string;

  @IsOptional()
  @IsString()
  assigneeName?: string;

  @IsOptional()
  @IsBoolean()
  handoverConfirmed?: boolean;

  @IsOptional()
  @IsString()
  returnDueAt?: string;

  @IsOptional()
  @IsString()
  returnCondition?: string;

  @IsOptional()
  @IsString()
  retiredReason?: string;

  @IsOptional()
  @IsString()
  location?: string;
}

export class CreateAssignmentDto {
  @IsString()
  assetId!: string;

  @IsOptional()
  @IsString()
  assigneeId?: string;

  @IsString()
  @MinLength(1)
  assigneeName!: string;

  @IsOptional()
  @IsBoolean()
  handoverConfirmed?: boolean;

  @IsOptional()
  @IsString()
  returnDueAt?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReturnAssetDto {
  @IsString()
  assetId!: string;

  @IsOptional()
  @IsString()
  returnCondition?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ScheduleMaintenanceDto {
  @IsString()
  assetId!: string;

  @IsString()
  @MinLength(2)
  issue!: string;

  @IsString()
  @MinLength(2)
  vendor!: string;

  @IsString()
  scheduledDate!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateMaintenanceDto {
  @IsOptional()
  @IsIn(MAINTENANCE_STATUSES)
  status?: (typeof MAINTENANCE_STATUSES)[number];

  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
