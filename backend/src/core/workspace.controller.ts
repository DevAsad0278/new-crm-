import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Perm, Tenant, TenantContext, TenantGuard } from '../common';
import {
  CreateInvitationDto,
  CreateRoleDto,
  UpdateInvitationDto,
  UpdateMemberDto,
  UpdateRoleDto,
  UpdateSettingsDto,
} from './dto/workspace.dto';
import { WorkspaceService } from './workspace.service';

@Controller('organizations/:org')
@UseGuards(TenantGuard)
export class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}

  @Get('context')
  getContext(@Tenant() tenant: TenantContext) {
    return this.workspace.getContext(tenant);
  }

  @Get('overview')
  getOverview(@Tenant() tenant: TenantContext) {
    return this.workspace.getOverview(tenant);
  }

  @Patch('settings')
  @Perm('workspace.settings.manage')
  updateSettings(@Tenant() tenant: TenantContext, @Body() dto: UpdateSettingsDto) {
    return this.workspace.updateSettings(tenant, dto);
  }

  @Get('people')
  @Perm('workspace.people.read')
  listPeople(@Tenant() tenant: TenantContext) {
    return this.workspace.listPeople(tenant);
  }

  @Patch('people/:memberId')
  @Perm('workspace.people.manage')
  updateMember(
    @Tenant() tenant: TenantContext,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.workspace.updateMember(tenant, memberId, dto);
  }

  @Get('roles')
  @Perm('workspace.roles.manage', 'workspace.people.read')
  listRoles(@Tenant() tenant: TenantContext) {
    return this.workspace.listRoles(tenant);
  }

  @Post('roles')
  @Perm('workspace.roles.manage')
  createRole(@Tenant() tenant: TenantContext, @Body() dto: CreateRoleDto) {
    return this.workspace.createRole(tenant, dto);
  }

  @Patch('roles/:roleId')
  @Perm('workspace.roles.manage')
  updateRole(
    @Tenant() tenant: TenantContext,
    @Param('roleId') roleId: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.workspace.updateRole(tenant, roleId, dto);
  }

  @Get('invitations')
  @Perm('workspace.people.manage', 'workspace.people.read')
  listInvitations(@Tenant() tenant: TenantContext) {
    return this.workspace.listInvitations(tenant);
  }

  @Post('invitations')
  @Perm('workspace.people.manage')
  createInvitation(@Tenant() tenant: TenantContext, @Body() dto: CreateInvitationDto) {
    return this.workspace.createInvitation(tenant, dto);
  }

  @Patch('invitations/:id')
  @Perm('workspace.people.manage')
  updateInvitation(
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body() dto: UpdateInvitationDto,
  ) {
    return this.workspace.updateInvitation(tenant, id, dto);
  }
}
