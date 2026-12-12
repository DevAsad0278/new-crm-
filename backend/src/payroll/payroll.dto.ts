import { IsDateString, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreatePayrollRunDto {
  @IsString()
  @IsNotEmpty()
  periodLabel!: string;

  @IsDateString()
  payDate!: string;

  @IsOptional()
  @IsString()
  currency?: string;
}

export class UpdatePayrollRunStatusDto {
  @IsIn(['draft', 'review', 'approved', 'processing', 'paid'])
  status!: 'draft' | 'review' | 'approved' | 'processing' | 'paid';
}
