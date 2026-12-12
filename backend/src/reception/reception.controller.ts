import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext } from '../common/decorators';
import { TenantGuard } from '../common/tenant.guard';
import {
  CheckInVisitorDto,
  CreateAppointmentDto,
  PreRegisterVisitorDto,
  UpdateAppointmentDto,
  UpdateReceptionSettingsDto,
  UpdateVisitorDto,
} from './reception.dto';
import { ReceptionService } from './reception.service';

@Controller('organizations/:org/reception')
@UseGuards(TenantGuard)
@RequireModule('reception')
@Perm('reception.visitor.read')
export class ReceptionController {
  constructor(private readonly reception: ReceptionService) {}

  @Get('visitors')
  listVisitors(
    @Tenant() tenant: TenantContext,
    @Query('status') status?: string,
    @Query('location') location?: string,
    @Query('host') host?: string,
    @Query('search') search?: string,
  ) {
    return this.reception.listVisitors(tenant, { status, location, host, search });
  }

  @Post('visitors/check-in')
  @Perm('reception.visitor.check_in')
  checkIn(@Tenant() tenant: TenantContext, @Body() dto: CheckInVisitorDto) {
    return this.reception.checkInVisitor(tenant, dto);
  }

  @Post('visitors/pre-register')
  @Perm('reception.visitor.check_in', 'reception.appointment.manage')
  preRegister(@Tenant() tenant: TenantContext, @Body() dto: PreRegisterVisitorDto) {
    return this.reception.preRegisterVisitor(tenant, dto);
  }

  @Get('visitors/:id')
  getVisitor(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.reception.getVisitor(tenant, id);
  }

  @Patch('visitors/:id')
  @Perm('reception.visitor.check_in', 'reception.visitor.check_out')
  updateVisitor(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateVisitorDto) {
    return this.reception.updateVisitor(tenant, id, dto);
  }

  @Post('visitors/:id/check-out')
  @HttpCode(200)
  @Perm('reception.visitor.check_out')
  checkOut(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.reception.checkOutVisitor(tenant, id);
  }

  @Get('queue')
  listQueue(@Tenant() tenant: TenantContext) {
    return this.reception.listQueue(tenant);
  }

  @Get('hosts')
  listHosts(@Tenant() tenant: TenantContext) {
    return this.reception.listHosts(tenant);
  }

  @Get('appointments')
  listAppointments(@Tenant() tenant: TenantContext, @Query('status') status?: string) {
    return this.reception.listAppointments(tenant, { status });
  }

  @Post('appointments')
  @Perm('reception.appointment.manage')
  createAppointment(@Tenant() tenant: TenantContext, @Body() dto: CreateAppointmentDto) {
    return this.reception.createAppointment(tenant, dto);
  }

  @Patch('appointments/:id')
  @Perm('reception.appointment.manage')
  updateAppointment(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateAppointmentDto) {
    return this.reception.updateAppointment(tenant, id, dto);
  }

  @Get('settings')
  getSettings(@Tenant() tenant: TenantContext) {
    return this.reception.getSettings(tenant);
  }

  @Patch('settings')
  @Perm('reception.settings.manage')
  updateSettings(@Tenant() tenant: TenantContext, @Body() dto: UpdateReceptionSettingsDto) {
    return this.reception.updateSettings(tenant, dto);
  }

  @Get('reports/overview')
  getOverviewReport(@Tenant() tenant: TenantContext) {
    return this.reception.getOverviewReport(tenant);
  }
}
