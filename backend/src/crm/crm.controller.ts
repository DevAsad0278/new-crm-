import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext, TenantGuard } from '../common';
import {
  CreateActivityDto,
  CreateCompanyDto,
  CreateContactDto,
  CreateLeadDto,
  CreateTaskDto,
  UpdateActivityDto,
  UpdateAutomationRuleDto,
  UpdateContactDto,
  UpdateLeadDto,
} from './crm.dto';
import { CrmService } from './crm.service';

@Controller('organizations/:org/crm')
@UseGuards(TenantGuard)
@RequireModule('crm')
@Perm('crm.lead.read')
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get('leads')
  listLeads(@Tenant() tenant: TenantContext, @Query('stage') stage?: string, @Query('search') search?: string) {
    return this.crm.listLeads(tenant, { stage, search });
  }

  @Post('leads')
  @Perm('crm.lead.create')
  createLead(@Tenant() tenant: TenantContext, @Body() dto: CreateLeadDto) {
    return this.crm.createLead(tenant, dto);
  }

  @Get('leads/:id')
  getLead(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.crm.getLead(tenant, id);
  }

  @Patch('leads/:id')
  @Perm('crm.lead.assign')
  updateLead(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateLeadDto) {
    return this.crm.updateLead(tenant, id, dto);
  }

  @Delete('leads/:id')
  @Perm('crm.lead.assign')
  deleteLead(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.crm.deleteLead(tenant, id);
  }

  @Get('contacts')
  listContacts(@Tenant() tenant: TenantContext) {
    return this.crm.listContacts(tenant);
  }

  @Post('contacts')
  @Perm('crm.lead.create')
  createContact(@Tenant() tenant: TenantContext, @Body() dto: CreateContactDto) {
    return this.crm.createContact(tenant, dto);
  }

  @Patch('contacts/:id')
  @Perm('crm.lead.assign')
  updateContact(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateContactDto) {
    return this.crm.updateContact(tenant, id, dto);
  }

  @Get('companies')
  listCompanies(@Tenant() tenant: TenantContext) {
    return this.crm.listCompanies(tenant);
  }

  @Post('companies')
  @Perm('crm.lead.create')
  createCompany(@Tenant() tenant: TenantContext, @Body() dto: CreateCompanyDto) {
    return this.crm.createCompany(tenant, dto);
  }

  @Get('activities')
  listActivities(@Tenant() tenant: TenantContext, @Query('type') type?: string) {
    return this.crm.listActivities(tenant, type);
  }

  @Post('activities')
  @Perm('crm.lead.create')
  createActivity(@Tenant() tenant: TenantContext, @Body() dto: CreateActivityDto) {
    return this.crm.createActivity(tenant, dto);
  }

  @Patch('activities/:id')
  @Perm('crm.lead.assign')
  updateActivity(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateActivityDto) {
    return this.crm.updateActivity(tenant, id, dto);
  }

  @Get('tasks')
  listTasks(@Tenant() tenant: TenantContext) {
    return this.crm.listTasks(tenant);
  }

  @Post('tasks')
  @Perm('crm.lead.create')
  createTask(@Tenant() tenant: TenantContext, @Body() dto: CreateTaskDto) {
    return this.crm.createTask(tenant, dto);
  }

  @Patch('tasks/:id')
  @Perm('crm.lead.assign')
  updateTask(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateActivityDto) {
    return this.crm.updateActivity(tenant, id, dto);
  }

  @Get('automation')
  @Perm('crm.automation.manage')
  listAutomation(@Tenant() tenant: TenantContext) {
    return this.crm.listAutomationRules(tenant);
  }

  @Patch('automation/:id')
  @Perm('crm.automation.manage')
  updateAutomation(
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body() dto: UpdateAutomationRuleDto,
  ) {
    return this.crm.updateAutomationRule(tenant, id, dto);
  }

  @Get('reports')
  getReports(@Tenant() tenant: TenantContext) {
    return this.crm.getReports(tenant);
  }
}
