import { Body, Controller, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext } from '../common/decorators';
import { TenantGuard } from '../common/tenant.guard';
import {
  CorrectAttendanceDto,
  CreateEmployeeDto,
  CreateLeaveRequestDto,
  UpdateEmployeeDto,
  UpdateLeaveStatusDto,
} from './hr.dto';
import { HrService } from './hr.service';

@Controller('organizations/:org/hr')
@UseGuards(TenantGuard)
@RequireModule('hr')
@Perm('hr.employee.read')
export class HrController {
  constructor(private readonly hr: HrService) {}

  @Get('summary')
  getSummary(@Tenant() tenant: TenantContext) {
    return this.hr.getSummary(tenant);
  }

  @Get('employees')
  listEmployees(@Tenant() tenant: TenantContext) {
    return this.hr.listEmployees(tenant);
  }

  @Post('employees')
  @Perm('hr.employee.create')
  createEmployee(@Tenant() tenant: TenantContext, @Body() dto: CreateEmployeeDto) {
    return this.hr.createEmployee(tenant, dto);
  }

  @Get('employees/:id')
  getEmployeeDetail(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.hr.getEmployeeDetail(tenant, id);
  }

  @Patch('employees/:id')
  @Perm('hr.employee.update')
  updateEmployee(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateEmployeeDto) {
    return this.hr.updateEmployee(tenant, id, dto);
  }

  @Get('departments')
  listDepartments(@Tenant() tenant: TenantContext) {
    return this.hr.listDepartments(tenant);
  }

  @Get('designations')
  listDesignations(@Tenant() tenant: TenantContext) {
    return this.hr.listDesignations(tenant);
  }

  @Get('attendance')
  listAttendance(@Tenant() tenant: TenantContext) {
    return this.hr.listAttendance(tenant);
  }

  @Post('attendance')
  @HttpCode(200)
  @Perm('hr.employee.update')
  correctAttendance(@Tenant() tenant: TenantContext, @Body() dto: CorrectAttendanceDto) {
    return this.hr.correctAttendance(tenant, dto);
  }

  @Get('leaves')
  listLeaves(@Tenant() tenant: TenantContext) {
    return this.hr.listLeaves(tenant);
  }

  @Post('leaves')
  createLeaveRequest(@Tenant() tenant: TenantContext, @Body() dto: CreateLeaveRequestDto) {
    return this.hr.createLeaveRequest(tenant, dto);
  }

  @Patch('leaves/:id')
  @Perm('hr.leave.approve')
  updateLeaveStatus(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateLeaveStatusDto) {
    return this.hr.updateLeaveStatus(tenant, id, dto);
  }

  @Get('shifts')
  listShifts(@Tenant() tenant: TenantContext) {
    return this.hr.listShifts(tenant);
  }

  @Get('performance')
  listPerformance(@Tenant() tenant: TenantContext) {
    return this.hr.listPerformance(tenant);
  }

  @Get('documents')
  listDocuments(@Tenant() tenant: TenantContext) {
    return this.hr.listDocuments(tenant);
  }
}
