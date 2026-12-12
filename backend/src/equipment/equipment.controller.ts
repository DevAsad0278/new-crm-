import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext, TenantGuard } from '../common';
import {
  CreateAssetDto,
  CreateAssignmentDto,
  CreateCategoryDto,
  ReturnAssetDto,
  ScheduleMaintenanceDto,
  UpdateAssetDto,
  UpdateMaintenanceDto,
} from './equipment.dto';
import { EquipmentService } from './equipment.service';

@Controller('organizations/:org/equipment')
@UseGuards(TenantGuard)
@RequireModule('equipment')
@Perm('equipment.asset.read')
export class EquipmentController {
  constructor(private readonly service: EquipmentService) {}

  @Get('categories')
  listCategories(@Tenant() tenant: TenantContext) {
    return this.service.listCategories(tenant);
  }

  @Post('categories')
  @Perm('equipment.asset.manage')
  createCategory(@Tenant() tenant: TenantContext, @Body() dto: CreateCategoryDto) {
    return this.service.createCategory(tenant, dto);
  }

  @Get('assets')
  listAssets(@Tenant() tenant: TenantContext, @Query('status') status?: string, @Query('category') category?: string) {
    return this.service.listAssets(tenant, status, category);
  }

  @Post('assets')
  @Perm('equipment.asset.manage')
  createAsset(@Tenant() tenant: TenantContext, @Body() dto: CreateAssetDto) {
    return this.service.createAsset(tenant, dto);
  }

  @Get('assets/:id')
  getAsset(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.service.getAssetDetail(tenant, id);
  }

  @Patch('assets/:id')
  @Perm('equipment.asset.manage')
  updateAsset(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateAssetDto) {
    return this.service.updateAsset(tenant, id, dto);
  }

  @Get('assignments')
  listAssignments(@Tenant() tenant: TenantContext) {
    return this.service.listAssignments(tenant);
  }

  @Post('assignments')
  @Perm('equipment.asset.manage')
  createAssignment(@Tenant() tenant: TenantContext, @Body() dto: CreateAssignmentDto) {
    return this.service.createAssignment(tenant, dto);
  }

  @Get('returns')
  listReturns(@Tenant() tenant: TenantContext) {
    return this.service.listReturns(tenant);
  }

  @Post('returns')
  @Perm('equipment.asset.manage')
  returnAsset(@Tenant() tenant: TenantContext, @Body() dto: ReturnAssetDto) {
    return this.service.returnAsset(tenant, dto);
  }

  @Get('maintenance')
  listMaintenance(@Tenant() tenant: TenantContext) {
    return this.service.listMaintenance(tenant);
  }

  @Post('maintenance')
  @Perm('equipment.asset.manage')
  scheduleMaintenance(@Tenant() tenant: TenantContext, @Body() dto: ScheduleMaintenanceDto) {
    return this.service.scheduleMaintenance(tenant, dto);
  }

  @Patch('maintenance/:id')
  @Perm('equipment.asset.manage')
  updateMaintenance(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateMaintenanceDto) {
    return this.service.updateMaintenance(tenant, id, dto);
  }

  @Get('reports')
  getReports(@Tenant() tenant: TenantContext) {
    return this.service.getReports(tenant);
  }
}
