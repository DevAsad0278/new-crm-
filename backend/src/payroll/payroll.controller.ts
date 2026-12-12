import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext } from '../common/decorators';
import { TenantGuard } from '../common/tenant.guard';
import { CreatePayrollRunDto, UpdatePayrollRunStatusDto } from './payroll.dto';
import { PayrollService } from './payroll.service';

@Controller('organizations/:org/payroll')
@UseGuards(TenantGuard)
@RequireModule('payroll')
@Perm('payroll.payslip.self', 'payroll.read')
export class PayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get('runs')
  @Perm('payroll.read')
  listRuns(@Tenant() tenant: TenantContext) {
    return this.payroll.listRuns(tenant);
  }

  @Post('runs')
  @Perm('payroll.run.create')
  createRun(@Tenant() tenant: TenantContext, @Body() dto: CreatePayrollRunDto) {
    return this.payroll.createRun(tenant, dto);
  }

  @Get('runs/:id')
  @Perm('payroll.read')
  getRun(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.payroll.getRun(tenant, id);
  }

  @Patch('runs/:id')
  @Perm('payroll.read')
  updateRunStatus(
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body() dto: UpdatePayrollRunStatusDto,
  ) {
    return this.payroll.updateRunStatus(tenant, id, dto);
  }

  @Get('salary-structures')
  @Perm('payroll.read')
  listSalaryStructures(@Tenant() tenant: TenantContext) {
    return this.payroll.listSalaryStructures(tenant);
  }

  @Get('payslips')
  listPayslips(@Tenant() tenant: TenantContext) {
    return this.payroll.listPayslips(tenant);
  }

  @Get('deductions')
  @Perm('payroll.read')
  listDeductions(@Tenant() tenant: TenantContext) {
    return this.payroll.listDeductions(tenant);
  }
}
