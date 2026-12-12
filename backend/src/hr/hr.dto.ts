import { IsDateString, IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateEmployeeDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(2)
  department!: string;

  @IsString()
  @MinLength(2)
  designation!: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsIn(['full_time', 'part_time', 'contract'])
  employmentType?: 'full_time' | 'part_time' | 'contract';

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  workSchedule?: string;
}

export class UpdateEmployeeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  designation?: string;

  @IsOptional()
  @IsIn(['full_time', 'part_time', 'contract'])
  employmentType?: 'full_time' | 'part_time' | 'contract';

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsIn(['active', 'on_leave', 'probation', 'offboarding'])
  status?: 'active' | 'on_leave' | 'probation' | 'offboarding';

  @IsOptional()
  @IsString()
  managerName?: string;

  @IsOptional()
  @IsString()
  workSchedule?: string;
}

export class CorrectAttendanceDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsString()
  @IsNotEmpty()
  clockIn!: string;

  @IsString()
  @IsNotEmpty()
  clockOut!: string;

  @IsString()
  @IsNotEmpty()
  note!: string;
}

export class CreateLeaveRequestDto {
  @IsIn(['Annual Leave', 'Sick Leave', 'Personal Leave', 'Parental Leave'])
  leaveType!: 'Annual Leave' | 'Sick Leave' | 'Personal Leave' | 'Parental Leave';

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsString()
  @MinLength(2)
  reason!: string;
}

export class UpdateLeaveStatusDto {
  @IsIn(['approved', 'rejected', 'cancelled'])
  status!: 'approved' | 'rejected' | 'cancelled';

  @IsOptional()
  @IsString()
  decisionNote?: string;
}
