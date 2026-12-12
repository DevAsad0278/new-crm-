import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext, TenantGuard } from '../common';
import {
  CreateExpenseDto,
  CreateInvoiceDto,
  CreateTransactionDto,
  CreateVendorDto,
  UpdateExpenseDto,
  UpdateInvoiceDto,
} from './finance.dto';
import { FinanceService } from './finance.service';

@Controller('organizations/:org/finance')
@UseGuards(TenantGuard)
@RequireModule('finance')
@Perm('finance.read')
export class FinanceController {
  constructor(private readonly service: FinanceService) {}

  @Get('overview')
  getOverview(@Tenant() tenant: TenantContext) {
    return this.service.getOverview(tenant);
  }

  @Get('accounts')
  listAccounts(@Tenant() tenant: TenantContext) {
    return this.service.listAccounts(tenant);
  }

  @Get('invoices')
  listInvoices(@Tenant() tenant: TenantContext) {
    return this.service.listInvoices(tenant);
  }

  @Get('invoices/:id')
  getInvoice(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.service.getInvoice(tenant, id);
  }

  @Post('invoices')
  @Perm('finance.invoice.manage')
  createInvoice(@Tenant() tenant: TenantContext, @Body() dto: CreateInvoiceDto) {
    return this.service.createInvoice(tenant, dto);
  }

  @Patch('invoices/:id')
  @Perm('finance.invoice.manage')
  updateInvoice(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateInvoiceDto) {
    return this.service.updateInvoice(tenant, id, dto);
  }

  @Get('expenses')
  @Perm('finance.read', 'finance.expense.submit')
  listExpenses(@Tenant() tenant: TenantContext) {
    return this.service.listExpenses(tenant);
  }

  @Post('expenses')
  @Perm('finance.expense.submit', 'finance.read')
  submitExpense(@Tenant() tenant: TenantContext, @Body() dto: CreateExpenseDto) {
    return this.service.submitExpense(tenant, dto);
  }

  @Patch('expenses/:id')
  @Perm('finance.expense.approve')
  updateExpense(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateExpenseDto) {
    return this.service.updateExpenseStatus(tenant, id, dto);
  }

  @Get('vendors')
  listVendors(@Tenant() tenant: TenantContext) {
    return this.service.listVendors(tenant);
  }

  @Post('vendors')
  @Perm('finance.invoice.manage')
  createVendor(@Tenant() tenant: TenantContext, @Body() dto: CreateVendorDto) {
    return this.service.createVendor(tenant, dto);
  }

  @Get('budgets')
  listBudgets(@Tenant() tenant: TenantContext) {
    return this.service.listBudgets(tenant);
  }

  @Get('transactions')
  listTransactions(@Tenant() tenant: TenantContext) {
    return this.service.listTransactions(tenant);
  }

  @Post('transactions')
  @Perm('finance.invoice.manage')
  createTransaction(@Tenant() tenant: TenantContext, @Body() dto: CreateTransactionDto) {
    return this.service.createTransaction(tenant, dto);
  }

  @Get('reports')
  getReports(@Tenant() tenant: TenantContext) {
    return this.service.getReports(tenant);
  }
}
