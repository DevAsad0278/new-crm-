import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, AuditService, TenantContext, dateOnly, num, parseDate, stripNull } from '../common';
import { hasAnyPermission } from '../common/permissions';
import {
  CreateAssetDto,
  CreateAssignmentDto,
  CreateCategoryDto,
  ReturnAssetDto,
  ScheduleMaintenanceDto,
  UpdateAssetDto,
  UpdateMaintenanceDto,
} from './equipment.dto';

const VALID_TRANSITIONS: Record<string, string[]> = {
  available: ['available', 'assigned', 'maintenance', 'retired'],
  assigned: ['assigned', 'available', 'maintenance', 'retired'],
  maintenance: ['maintenance', 'available', 'retired'],
  retired: ['retired'],
};

@Injectable()
export class EquipmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private canSeeFinancials(tenant: TenantContext): boolean {
    return hasAnyPermission(tenant.membership.permissions, ['equipment.asset.financials']);
  }

  private serializeAsset(a: any, includeFinancials: boolean) {
    return stripNull({
      id: a.id,
      organizationId: a.organizationId,
      assetTag: a.assetTag,
      name: a.name,
      category: a.category,
      serialNumber: a.serialNumber,
      location: a.location,
      purchaseDate: dateOnly(a.purchaseDate),
      purchaseValue: includeFinancials ? num(a.purchaseValue) : undefined,
      currency: a.currency,
      warrantyEndDate: dateOnly(a.warrantyEndDate),
      status: a.status,
      assigneeId: a.assigneeId ?? undefined,
      assigneeName: a.assigneeName ?? undefined,
      handoverConfirmed: a.handoverConfirmed ?? undefined,
      returnDueAt: dateOnly(a.returnDueAt),
      retiredReason: a.retiredReason ?? undefined,
    });
  }

  private serializeMaintenance(m: any) {
    return stripNull({
      id: m.id,
      organizationId: m.organizationId,
      assetId: m.assetId,
      assetTag: m.assetTag,
      assetName: m.assetName,
      issue: m.issue,
      vendor: m.vendor,
      scheduledDate: dateOnly(m.scheduledDate),
      completedAt: dateOnly(m.completedAt),
      cost: num(m.cost),
      currency: m.currency,
      status: m.status,
      notes: m.notes ?? undefined,
    });
  }

  private serializeAssignment(asg: any) {
    return stripNull({
      id: asg.id,
      organizationId: asg.organizationId,
      assetId: asg.assetId,
      assetTag: asg.asset?.assetTag,
      assetName: asg.asset?.name,
      location: asg.asset?.location,
      assigneeId: asg.assigneeId ?? undefined,
      assigneeName: asg.assigneeName,
      handoverConfirmed: asg.handoverConfirmed,
      assignedAt: dateOnly(asg.assignedAt),
      returnDueAt: dateOnly(asg.returnDueAt),
      returnedAt: dateOnly(asg.returnedAt),
      returnCondition: asg.returnCondition ?? undefined,
      notes: asg.notes ?? undefined,
      status: asg.status,
    });
  }

  async listCategories(tenant: TenantContext) {
    const items = await this.prisma.equipmentCategory.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { name: 'asc' },
    });
    return { items: items.map((c) => stripNull({ id: c.id, organizationId: c.organizationId, name: c.name, description: c.description ?? undefined })) };
  }

  async createCategory(tenant: TenantContext, dto: CreateCategoryDto) {
    const existing = await this.prisma.equipmentCategory.findUnique({
      where: { organizationId_name: { organizationId: tenant.org.id, name: dto.name.trim() } },
    });
    if (existing) throw ApiError.validation('Category already exists.', { name: 'Category already exists.' });
    const category = await this.prisma.equipmentCategory.create({
      data: { organizationId: tenant.org.id, name: dto.name.trim(), description: dto.description?.trim() ?? null },
    });
    return { category: stripNull({ id: category.id, organizationId: category.organizationId, name: category.name, description: category.description ?? undefined }) };
  }

  async listAssets(tenant: TenantContext, status?: string, category?: string) {
    const where: any = { organizationId: tenant.org.id };
    if (status) where.status = status;
    if (category) where.category = category;
    const assets = await this.prisma.equipmentAsset.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    const fin = this.canSeeFinancials(tenant);
    return { items: assets.map((a) => this.serializeAsset(a, fin)) };
  }

  private async nextAssetTag(orgId: string, orgSlug: string): Promise<string> {
    const count = await this.prisma.equipmentAsset.count({ where: { organizationId: orgId } });
    const prefix = orgSlug.slice(0, 2).toUpperCase() || 'EQ';
    let seq = count + 1;
    while (true) {
      const candidate = `${prefix}-AST-${String(seq).padStart(3, '0')}`;
      const exists = await this.prisma.equipmentAsset.findUnique({
        where: { organizationId_assetTag: { organizationId: orgId, assetTag: candidate } },
      });
      if (!exists) return candidate;
      seq++;
    }
  }

  async createAsset(tenant: TenantContext, dto: CreateAssetDto) {
    const tag = dto.assetTag?.trim() || (await this.nextAssetTag(tenant.org.id, tenant.org.slug));
    const dup = await this.prisma.equipmentAsset.findUnique({
      where: { organizationId_assetTag: { organizationId: tenant.org.id, assetTag: tag } },
    });
    if (dup) throw ApiError.validation(`Asset tag ${tag} already exists.`, { assetTag: 'Asset tag must be unique.' });

    const purchaseDate = parseDate(dto.purchaseDate) ?? new Date();
    const warrantyEndDate = parseDate(dto.warrantyEndDate) ?? new Date(new Date(purchaseDate).setFullYear(purchaseDate.getFullYear() + 3));
    const serialNumber = dto.serialNumber?.trim() || `SN-${randomBytes(4).toString('hex').toUpperCase()}`;

    const asset = await this.prisma.equipmentAsset.create({
      data: {
        organizationId: tenant.org.id,
        assetTag: tag,
        name: dto.name.trim(),
        category: dto.category.trim(),
        serialNumber,
        location: dto.location?.trim() || 'Main Vault',
        purchaseDate,
        purchaseValue: dto.purchaseValue ?? 1850,
        currency: dto.currency ?? tenant.org.currency,
        warrantyEndDate,
        status: 'available',
      },
    });
    await this.audit.logTenant(tenant, 'equipment.asset.created', `${asset.assetTag} (${asset.name})`);
    return { asset: this.serializeAsset(asset, this.canSeeFinancials(tenant)) };
  }

  async getAssetDetail(tenant: TenantContext, id: string) {
    const asset = await this.prisma.equipmentAsset.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: {
        maintenance: { orderBy: { scheduledDate: 'desc' } },
        assignments: { orderBy: { assignedAt: 'desc' } },
      },
    });
    if (!asset) throw ApiError.notFound('Asset not found.');
    const fin = this.canSeeFinancials(tenant);
    return {
      asset: this.serializeAsset(asset, fin),
      maintenance: asset.maintenance.map((m) => this.serializeMaintenance(m)),
      assignments: asset.assignments.map((asg) => this.serializeAssignment({ ...asg, asset })),
    };
  }

  async updateAsset(tenant: TenantContext, id: string, dto: UpdateAssetDto) {
    const asset = await this.prisma.equipmentAsset.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!asset) throw ApiError.notFound('Asset not found.');

    const nextStatus = dto.status ?? asset.status;
    const allowed = VALID_TRANSITIONS[asset.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw ApiError.validation(`Cannot transition asset from ${asset.status} to ${nextStatus}.`, {
        status: `Invalid status transition from ${asset.status} to ${nextStatus}.`,
      });
    }

    if (nextStatus === 'assigned') {
      const assigneeName = dto.assigneeName !== undefined ? dto.assigneeName.trim() : asset.assigneeName;
      if (!assigneeName) {
        throw ApiError.validation('Assignee name is required when assigning an asset.', { assigneeName: 'Assignee name is required.' });
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // Close active assignment when returning to available, moving to maintenance, or retiring
      if (asset.status === 'assigned' && nextStatus !== 'assigned') {
        await tx.equipmentAssignment.updateMany({
          where: { assetId: asset.id, organizationId: tenant.org.id, status: 'active' },
          data: {
            status: 'returned',
            returnedAt: new Date(),
            returnCondition: dto.returnCondition?.trim() ?? (nextStatus === 'retired' ? 'retired' : 'good'),
          },
        });
      }

      // Create assignment history record on transition into assigned
      if (asset.status !== 'assigned' && nextStatus === 'assigned') {
        await tx.equipmentAssignment.create({
          data: {
            organizationId: tenant.org.id,
            assetId: asset.id,
            assigneeId: dto.assigneeId?.trim() ?? null,
            assigneeName: dto.assigneeName!.trim(),
            handoverConfirmed: dto.handoverConfirmed ?? false,
            returnDueAt: parseDate(dto.returnDueAt) ?? null,
            status: 'active',
          },
        });
      } else if (asset.status === 'assigned' && nextStatus === 'assigned' && dto.handoverConfirmed !== undefined) {
        await tx.equipmentAssignment.updateMany({
          where: { assetId: asset.id, organizationId: tenant.org.id, status: 'active' },
          data: { handoverConfirmed: dto.handoverConfirmed },
        });
      }

      const clearAssignee = nextStatus === 'available' || nextStatus === 'retired';
      return tx.equipmentAsset.update({
        where: { id: asset.id },
        data: {
          status: nextStatus,
          assigneeId: clearAssignee ? null : dto.assigneeId !== undefined ? dto.assigneeId || null : asset.assigneeId,
          assigneeName: clearAssignee ? null : dto.assigneeName !== undefined ? dto.assigneeName.trim() || null : asset.assigneeName,
          handoverConfirmed: clearAssignee ? null : dto.handoverConfirmed !== undefined ? dto.handoverConfirmed : asset.handoverConfirmed,
          returnDueAt: clearAssignee ? null : dto.returnDueAt !== undefined ? parseDate(dto.returnDueAt) ?? null : asset.returnDueAt,
          retiredReason: nextStatus === 'retired' ? dto.retiredReason?.trim() ?? asset.retiredReason ?? 'Disposed / End of life' : asset.retiredReason,
          retiredAt: nextStatus === 'retired' ? asset.retiredAt ?? new Date() : asset.retiredAt,
          location: dto.location !== undefined ? dto.location.trim() : asset.location,
        },
      });
    });

    if (nextStatus !== asset.status) {
      await this.audit.logTenant(tenant, `equipment.asset.${nextStatus}`, `${updated.assetTag} (${updated.name})`, {
        fromStatus: asset.status,
        toStatus: nextStatus,
      });
    }

    return { asset: this.serializeAsset(updated, this.canSeeFinancials(tenant)) };
  }

  async listAssignments(tenant: TenantContext) {
    const items = await this.prisma.equipmentAssignment.findMany({
      where: { organizationId: tenant.org.id },
      include: { asset: { select: { assetTag: true, name: true, location: true } } },
      orderBy: { assignedAt: 'desc' },
    });
    return { items: items.map((a) => this.serializeAssignment(a)) };
  }

  async createAssignment(tenant: TenantContext, dto: CreateAssignmentDto) {
    const res = await this.updateAsset(tenant, dto.assetId, {
      status: 'assigned',
      assigneeId: dto.assigneeId,
      assigneeName: dto.assigneeName,
      handoverConfirmed: dto.handoverConfirmed ?? true,
      returnDueAt: dto.returnDueAt,
    });
    const latest = await this.prisma.equipmentAssignment.findFirst({
      where: { assetId: dto.assetId, organizationId: tenant.org.id, status: 'active' },
      include: { asset: { select: { assetTag: true, name: true, location: true } } },
      orderBy: { assignedAt: 'desc' },
    });
    return { assignment: latest ? this.serializeAssignment(latest) : undefined, asset: res.asset };
  }

  async listReturns(tenant: TenantContext) {
    const items = await this.prisma.equipmentAssignment.findMany({
      where: {
        organizationId: tenant.org.id,
        OR: [{ status: 'returned' }, { returnDueAt: { not: null } }],
      },
      include: { asset: { select: { assetTag: true, name: true, location: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    return { items: items.map((a) => this.serializeAssignment(a)) };
  }

  async returnAsset(tenant: TenantContext, dto: ReturnAssetDto) {
    return this.updateAsset(tenant, dto.assetId, {
      status: 'available',
      returnCondition: dto.returnCondition ?? 'good',
    });
  }

  async listMaintenance(tenant: TenantContext) {
    const items = await this.prisma.equipmentMaintenance.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { scheduledDate: 'desc' },
    });
    return { items: items.map((m) => this.serializeMaintenance(m)) };
  }

  async scheduleMaintenance(tenant: TenantContext, dto: ScheduleMaintenanceDto) {
    const asset = await this.prisma.equipmentAsset.findFirst({
      where: { id: dto.assetId, organizationId: tenant.org.id },
    });
    if (!asset) throw ApiError.notFound('Asset not found.');
    if (asset.status === 'retired') {
      throw ApiError.validation('Cannot schedule maintenance for a retired asset.');
    }

    const scheduledDate = parseDate(dto.scheduledDate);
    if (!scheduledDate) {
      throw ApiError.validation('Invalid scheduled date.', { scheduledDate: 'Provide a valid ISO date.' });
    }

    const maint = await this.prisma.$transaction(async (tx) => {
      if (asset.status === 'available' || asset.status === 'assigned') {
        if (asset.status === 'assigned') {
          await tx.equipmentAssignment.updateMany({
            where: { assetId: asset.id, organizationId: tenant.org.id, status: 'active' },
            data: { status: 'returned', returnedAt: new Date(), returnCondition: 'maintenance' },
          });
        }
        await tx.equipmentAsset.update({
          where: { id: asset.id },
          data: { status: 'maintenance', assigneeId: null, assigneeName: null, handoverConfirmed: null },
        });
      }

      return tx.equipmentMaintenance.create({
        data: {
          organizationId: tenant.org.id,
          assetId: asset.id,
          assetTag: asset.assetTag,
          assetName: asset.name,
          issue: dto.issue.trim(),
          vendor: dto.vendor.trim(),
          scheduledDate,
          cost: dto.cost ?? 0,
          currency: dto.currency ?? asset.currency,
          status: 'scheduled',
          notes: dto.notes?.trim() ?? null,
        },
      });
    });

    await this.audit.logTenant(tenant, 'equipment.maintenance.scheduled', `${asset.assetTag}: ${maint.issue}`);
    return { maintenance: this.serializeMaintenance(maint) };
  }

  async updateMaintenance(tenant: TenantContext, id: string, dto: UpdateMaintenanceDto) {
    const maint = await this.prisma.equipmentMaintenance.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!maint) throw ApiError.notFound('Maintenance ticket not found.');
    if (maint.status === 'completed' && dto.status && dto.status !== 'completed') {
      throw ApiError.validation('Completed maintenance tickets cannot be reopened.');
    }

    const nextStatus = dto.status ?? maint.status;
    const updated = await this.prisma.$transaction(async (tx) => {
      const m = await tx.equipmentMaintenance.update({
        where: { id: maint.id },
        data: {
          status: nextStatus,
          cost: dto.cost !== undefined ? dto.cost : maint.cost,
          notes: dto.notes !== undefined ? dto.notes.trim() : maint.notes,
          completedAt: nextStatus === 'completed' ? maint.completedAt ?? new Date() : maint.completedAt,
        },
      });

      if (nextStatus === 'completed') {
        const asset = await tx.equipmentAsset.findUnique({ where: { id: maint.assetId } });
        if (asset && asset.status === 'maintenance') {
          await tx.equipmentAsset.update({ where: { id: asset.id }, data: { status: 'available' } });
        }
      }
      return m;
    });

    await this.audit.logTenant(tenant, `equipment.maintenance.${nextStatus}`, `${maint.assetTag}: ${maint.issue}`);
    return { maintenance: this.serializeMaintenance(updated) };
  }

  async getReports(tenant: TenantContext) {
    const [assets, maintenance] = await Promise.all([
      this.prisma.equipmentAsset.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.equipmentMaintenance.findMany({ where: { organizationId: tenant.org.id } }),
    ]);

    const now = new Date();
    const soon = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
    const fin = this.canSeeFinancials(tenant);

    const byStatus: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    let totalValue = 0;
    let warrantyExpiringSoon = 0;
    let overdueReturns = 0;

    for (const a of assets) {
      byStatus[a.status] = (byStatus[a.status] ?? 0) + 1;
      byCategory[a.category] = (byCategory[a.category] ?? 0) + 1;
      if (fin) totalValue += num(a.purchaseValue);
      if (a.warrantyEndDate <= soon && a.status !== 'retired') warrantyExpiringSoon++;
      if (a.returnDueAt && a.returnDueAt < now && a.status === 'assigned') overdueReturns++;
    }

    const maintenanceCostTotal = maintenance.reduce((s, m) => s + num(m.cost), 0);

    return {
      totalAssets: assets.length,
      byStatus,
      byCategory,
      totalValue: fin ? totalValue : undefined,
      warrantyExpiringSoon,
      overdueReturns,
      maintenanceCount: maintenance.length,
      maintenanceCostTotal,
      items: assets.map((a) => this.serializeAsset(a, fin)),
    };
  }
}
