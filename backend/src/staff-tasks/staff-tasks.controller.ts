import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext } from '../common/decorators';
import { TenantGuard } from '../common/tenant.guard';
import {
  AddTeamMemberDto,
  CreateChecklistItemDto,
  CreateCommentDto,
  CreateProjectDto,
  CreateTaskDto,
  CreateTeamDto,
  ReviewTaskDto,
  UpdateChecklistItemDto,
  UpdateProjectDto,
  UpdateStaffTaskSettingsDto,
  UpdateTaskDto,
  UpdateTeamDto,
} from './staff-tasks.dto';
import { StaffTasksService } from './staff-tasks.service';

@Controller('organizations/:org/staff-tasks')
@UseGuards(TenantGuard)
@RequireModule('staff_tasks')
@Perm('staff_tasks.task.read')
export class StaffTasksController {
  constructor(private readonly staffTasks: StaffTasksService) {}

  @Get('tasks')
  listTasks(
    @Tenant() tenant: TenantContext,
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('assigneeId') assigneeId?: string,
    @Query('department') department?: string,
    @Query('category') category?: string,
    @Query('projectId') projectId?: string,
    @Query('teamId') teamId?: string,
    @Query('search') search?: string,
  ) {
    return this.staffTasks.listTasks(tenant, { status, priority, assigneeId, department, category, projectId, teamId, search });
  }

  @Get('my-tasks')
  myTasks(@Tenant() tenant: TenantContext, @Query('status') status?: string) {
    return this.staffTasks.listTasks(tenant, { assigneeId: tenant.user.id, status });
  }

  @Get('assigned-by-me')
  assignedByMe(@Tenant() tenant: TenantContext, @Query('status') status?: string) {
    return this.staffTasks.listTasks(tenant, { createdById: tenant.user.id, status });
  }

  @Post('tasks')
  @Perm('staff_tasks.task.create')
  createTask(@Tenant() tenant: TenantContext, @Body() dto: CreateTaskDto) {
    return this.staffTasks.createTask(tenant, dto);
  }

  @Get('tasks/:id')
  getTask(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.staffTasks.getTask(tenant, id);
  }

  @Patch('tasks/:id')
  @Perm('staff_tasks.task.update', 'staff_tasks.task.assign', 'staff_tasks.task.submit_for_review', 'staff_tasks.task.approve')
  updateTask(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateTaskDto) {
    return this.staffTasks.updateTask(tenant, id, dto);
  }

  @Post('tasks/:id/submit-for-review')
  @HttpCode(200)
  @Perm('staff_tasks.task.submit_for_review', 'staff_tasks.task.update')
  submitForReview(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.staffTasks.submitForReview(tenant, id);
  }

  @Post('tasks/:id/approve')
  @HttpCode(200)
  @Perm('staff_tasks.task.approve')
  approveTask(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: ReviewTaskDto) {
    return this.staffTasks.approveTask(tenant, id, dto);
  }

  @Post('tasks/:id/return')
  @HttpCode(200)
  @Perm('staff_tasks.task.approve')
  returnTask(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: ReviewTaskDto) {
    return this.staffTasks.returnTask(tenant, id, dto);
  }

  @Post('tasks/:id/comments')
  @Perm('staff_tasks.task.update', 'staff_tasks.task.comment')
  addComment(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: CreateCommentDto) {
    return this.staffTasks.addComment(tenant, id, dto);
  }

  @Post('tasks/:id/checklist')
  @Perm('staff_tasks.task.update')
  addChecklistItem(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: CreateChecklistItemDto) {
    return this.staffTasks.addChecklistItem(tenant, id, dto);
  }

  @Patch('tasks/:id/checklist/:itemId')
  @Perm('staff_tasks.task.update')
  updateChecklistItem(
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateChecklistItemDto,
  ) {
    return this.staffTasks.updateChecklistItem(tenant, id, itemId, dto);
  }

  @Get('projects')
  listProjects(@Tenant() tenant: TenantContext) {
    return this.staffTasks.listProjects(tenant);
  }

  @Post('projects')
  @Perm('staff_tasks.task.create', 'staff_tasks.settings.manage')
  createProject(@Tenant() tenant: TenantContext, @Body() dto: CreateProjectDto) {
    return this.staffTasks.createProject(tenant, dto);
  }

  @Patch('projects/:id')
  @Perm('staff_tasks.task.update', 'staff_tasks.settings.manage')
  updateProject(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.staffTasks.updateProject(tenant, id, dto);
  }

  @Get('teams')
  listTeams(@Tenant() tenant: TenantContext) {
    return this.staffTasks.listTeams(tenant);
  }

  @Post('teams')
  @Perm('staff_tasks.task.assign', 'staff_tasks.settings.manage')
  createTeam(@Tenant() tenant: TenantContext, @Body() dto: CreateTeamDto) {
    return this.staffTasks.createTeam(tenant, dto);
  }

  @Patch('teams/:id')
  @Perm('staff_tasks.task.assign', 'staff_tasks.settings.manage')
  updateTeam(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateTeamDto) {
    return this.staffTasks.updateTeam(tenant, id, dto);
  }

  @Post('teams/:id/members')
  @Perm('staff_tasks.task.assign', 'staff_tasks.settings.manage')
  addTeamMember(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: AddTeamMemberDto) {
    return this.staffTasks.addTeamMember(tenant, id, dto);
  }

  @Delete('teams/:id/members/:userId')
  @Perm('staff_tasks.task.assign', 'staff_tasks.settings.manage')
  removeTeamMember(@Tenant() tenant: TenantContext, @Param('id') id: string, @Param('userId') userId: string) {
    return this.staffTasks.removeTeamMember(tenant, id, userId);
  }

  @Get('settings')
  getSettings(@Tenant() tenant: TenantContext) {
    return this.staffTasks.getSettings(tenant);
  }

  @Patch('settings')
  @Perm('staff_tasks.settings.manage')
  updateSettings(@Tenant() tenant: TenantContext, @Body() dto: UpdateStaffTaskSettingsDto) {
    return this.staffTasks.updateSettings(tenant, dto);
  }

  @Get('reports/overview')
  getOverviewReport(@Tenant() tenant: TenantContext) {
    return this.staffTasks.getOverviewReport(tenant);
  }
}
