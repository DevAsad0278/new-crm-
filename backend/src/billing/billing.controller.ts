import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Perm, Tenant, TenantContext } from '../common/decorators';
import { TenantGuard } from '../common/tenant.guard';
import { AuditLogQueryDto, SubscriptionChangeDto } from './billing.dto';
import { BillingService } from './billing.service';

@Controller('organizations/:org')
@UseGuards(TenantGuard)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('subscription')
  getSubscription(@Tenant() tenant: TenantContext) {
    return this.billingService.getSubscription(tenant);
  }

  @Post('subscription/preview')
  @Perm('workspace.subscription.manage')
  previewSubscription(@Tenant() tenant: TenantContext, @Body() dto: SubscriptionChangeDto) {
    return this.billingService.previewSubscriptionChange(tenant, dto);
  }

  @Patch('subscription')
  @Perm('workspace.subscription.manage')
  requestSubscriptionChange(@Tenant() tenant: TenantContext, @Body() dto: SubscriptionChangeDto) {
    return this.billingService.requestSubscriptionChange(tenant, dto);
  }

  @Get('billing')
  @Perm('workspace.subscription.manage')
  listInvoices(@Tenant() tenant: TenantContext) {
    return this.billingService.listInvoices(tenant);
  }

  @Get('notifications')
  listNotifications(@Tenant() tenant: TenantContext) {
    return this.billingService.listNotifications(tenant);
  }

  @Post('notifications/read-all')
  markAllNotificationsRead(@Tenant() tenant: TenantContext) {
    return this.billingService.markAllNotificationsRead(tenant);
  }

  @Patch('notifications/:id')
  markNotificationRead(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.billingService.markNotificationRead(tenant, id);
  }

  @Get('audit-logs')
  @Perm('workspace.audit.read')
  listAuditLogs(@Tenant() tenant: TenantContext, @Query() query: AuditLogQueryDto) {
    return this.billingService.listAuditLogs(tenant, query);
  }
}
