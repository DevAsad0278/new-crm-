import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

const DEFAULT_CATEGORIES = ['Laptop', 'Monitor', 'Audio/Video', 'Mobile Device', 'Network'];

export default async function seedEquipment(prisma: PrismaClient) {
  const assets = loadSeed<any[]>('assets');
  const maintenance = loadSeed<any[]>('maintenance');

  const orgIds = [...new Set(assets.map((a) => a.organizationId))];
  for (const orgId of orgIds) {
    for (const name of DEFAULT_CATEGORIES) {
      await prisma.equipmentCategory.upsert({
        where: { organizationId_name: { organizationId: orgId, name } },
        update: {},
        create: { organizationId: orgId, name, description: `${name} hardware assets` },
      });
    }
  }

  for (const a of assets) {
    const data = {
      organizationId: a.organizationId,
      assetTag: a.assetTag,
      name: a.name,
      category: a.category,
      serialNumber: a.serialNumber,
      location: a.location,
      purchaseDate: d(a.purchaseDate) ?? new Date(),
      purchaseValue: Number(a.purchaseValue ?? 0),
      currency: a.currency ?? 'USD',
      warrantyEndDate: d(a.warrantyEndDate) ?? new Date(),
      status: a.status ?? 'available',
      assigneeId: a.assigneeId ?? null,
      assigneeName: a.assigneeName ?? null,
      handoverConfirmed: a.handoverConfirmed ?? null,
      returnDueAt: d(a.returnDueAt) ?? null,
    };
    await prisma.equipmentAsset.upsert({ where: { id: a.id }, update: data, create: { id: a.id, ...data } });

    if (a.status === 'assigned' && a.assigneeName) {
      const assignId = `asg_${a.id}`;
      await prisma.equipmentAssignment.upsert({
        where: { id: assignId },
        update: {
          assigneeName: a.assigneeName,
          handoverConfirmed: Boolean(a.handoverConfirmed),
          returnDueAt: d(a.returnDueAt) ?? null,
          status: 'active',
        },
        create: {
          id: assignId,
          organizationId: a.organizationId,
          assetId: a.id,
          assigneeName: a.assigneeName,
          handoverConfirmed: Boolean(a.handoverConfirmed),
          assignedAt: d(a.purchaseDate) ?? new Date(),
          returnDueAt: d(a.returnDueAt) ?? null,
          status: 'active',
        },
      });
    }
  }

  for (const m of maintenance) {
    const data = {
      organizationId: m.organizationId,
      assetId: m.assetId,
      assetTag: m.assetTag,
      assetName: m.assetName,
      issue: m.issue,
      vendor: m.vendor,
      scheduledDate: d(m.scheduledDate) ?? new Date(),
      cost: Number(m.cost ?? 0),
      currency: m.currency ?? 'USD',
      status: m.status ?? 'scheduled',
    };
    await prisma.equipmentMaintenance.upsert({ where: { id: m.id }, update: data, create: { id: m.id, ...data } });
  }
}
