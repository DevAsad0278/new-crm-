import { Body, Controller, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators';
import { PlatformAdminGuard } from './platform-admin.guard';
import {
  CreateInvoiceDto,
  CreatePlanDto,
  PlatformAuditQueryDto,
  RejectChangeRequestDto,
  UpdateInvoiceStatusDto,
  UpdateOrgStatusDto,
  UpdatePlanDto,
  UpsertOrgSubscriptionDto,
} from './platform.dto';
import { PlatformService } from './platform.service';

@Controller('platform')
@UseGuards(PlatformAdminGuard)
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('overview')
  getOverview() {
    return this.platformService.getOverview();
  }

  @Get('organizations')
  listOrganizations() {
    return this.platformService.listOrganizations();
  }

  @Get('organizations/:id')
  getOrganizationDetail(@Param('id') id: string) {
    return this.platformService.getOrganizationDetail(id);
  }

  @Patch('organizations/:id/status')
  updateOrganizationStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateOrgStatusDto,
  ) {
    return this.platformService.updateOrganizationStatus(id, user, dto);
  }

  @Put('organizations/:id/subscription')
  upsertOrganizationSubscription(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpsertOrgSubscriptionDto,
  ) {
    return this.platformService.upsertOrganizationSubscription(id, user, dto);
  }

  @Post('organizations/:id/invoices')
  createInvoice(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateInvoiceDto,
  ) {
    return this.platformService.createInvoice(id, user, dto);
  }

  @Get('subscriptions')
  listSubscriptions() {
    return this.platformService.listSubscriptions();
  }

  @Get('plans')
  listPlans() {
    return this.platformService.listPlans();
  }

  @Patch('plans')
  updatePlan(@CurrentUser() user: AuthUser, @Body() dto: UpdatePlanDto) {
    return this.platformService.updatePlan(user, dto);
  }

  @Post('plans')
  createPlan(@CurrentUser() user: AuthUser, @Body() dto: CreatePlanDto) {
    return this.platformService.createPlan(user, dto);
  }

  @Get('users')
  listUsers() {
    return this.platformService.listUsers();
  }

  @Get('audit-logs')
  listAuditLogs(@Query() query: PlatformAuditQueryDto) {
    return this.platformService.listAuditLogs(query);
  }

  @Get('change-requests')
  listChangeRequests() {
    return this.platformService.listChangeRequests();
  }

  @Post('change-requests/:id/apply')
  applyChangeRequest(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.platformService.applyChangeRequest(id, user);
  }

  @Post('change-requests/:id/reject')
  rejectChangeRequest(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: RejectChangeRequestDto,
  ) {
    return this.platformService.rejectChangeRequest(id, user, dto);
  }

  @Patch('invoices/:invoiceId')
  updateInvoiceStatus(
    @Param('invoiceId') invoiceId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateInvoiceStatusDto,
  ) {
    return this.platformService.updateInvoiceStatus(invoiceId, user, dto);
  }
}
