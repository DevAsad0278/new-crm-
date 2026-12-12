import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const INVOICE_STATUSES = ['draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void'] as const;
export const EXPENSE_STATUSES = ['draft', 'pending_approval', 'approved', 'reimbursed', 'rejected'] as const;
export const TRANSACTION_TYPES = ['credit', 'debit'] as const;
export const TRANSACTION_STATUSES = ['posted', 'pending', 'reversed'] as const;

export class InvoiceLineItemDto {
  @IsString()
  @MinLength(1)
  description!: string;

  @IsNumber()
  @Min(0.01)
  quantity!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;
}

export class CreateInvoiceDto {
  @IsString()
  @MinLength(2)
  counterpartyName!: string;

  @IsEmail()
  counterpartyEmail!: string;

  @IsOptional()
  @IsString()
  issuedAt?: string;

  @IsString()
  dueAt!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsIn(['draft', 'issued'])
  status?: 'draft' | 'issued';

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineItemDto)
  lineItems!: InvoiceLineItemDto[];
}

export class RecordPaymentDto {
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsString()
  @MinLength(2)
  method!: string;

  @IsOptional()
  @IsString()
  paidAt?: string;
}

export class UpdateInvoiceDto {
  @IsOptional()
  @IsIn(INVOICE_STATUSES)
  status?: (typeof INVOICE_STATUSES)[number];

  @IsOptional()
  @ValidateNested()
  @Type(() => RecordPaymentDto)
  payment?: RecordPaymentDto;
}

export class CreateExpenseDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  costCenter?: string;

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsOptional()
  @IsString()
  incurredAt?: string;

  @IsOptional()
  @IsString()
  receiptFileName?: string;
}

export class UpdateExpenseDto {
  @IsIn(EXPENSE_STATUSES)
  status!: (typeof EXPENSE_STATUSES)[number];

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

export class CreateVendorDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(2)
  category!: string;

  @IsEmail()
  contactEmail!: string;

  @IsOptional()
  @IsString()
  paymentTerms?: string;

  @IsOptional()
  @IsString()
  currency?: string;
}

export class CreateTransactionDto {
  @IsString()
  @MinLength(2)
  description!: string;

  @IsString()
  @MinLength(2)
  accountName!: string;

  @IsIn(TRANSACTION_TYPES)
  type!: (typeof TRANSACTION_TYPES)[number];

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsIn(TRANSACTION_STATUSES)
  status?: (typeof TRANSACTION_STATUSES)[number];

  @IsOptional()
  @IsString()
  budgetId?: string;
}
