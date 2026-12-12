import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

export default async function seedReception(prisma: PrismaClient) {
  const visitors = loadSeed<any[]>('visitors');
  const appointments = loadSeed<any[]>('appointments');

  // Resolve host userIds by name within the org where possible
  const users = await prisma.user.findMany({ select: { id: true, name: true } });
  const userByName = new Map(users.map((u) => [u.name.toLowerCase(), u.id]));

  for (const v of visitors) {
    const data = {
      organizationId: v.organizationId,
      visitorName: v.visitorName,
      company: v.company ?? 'Independent',
      email: v.email ?? '',
      phone: v.phone ?? '',
      hostUserId: userByName.get(String(v.hostName).toLowerCase()) ?? null,
      hostName: v.hostName,
      hostDepartment: v.hostDepartment ?? 'Operations',
      purpose: v.purpose,
      location: v.location,
      badgeCode: v.badgeCode ?? null,
      policyAcknowledged: Boolean(v.policyAcknowledged),
      status: v.status,
      expectedAt: d(v.expectedAt) ?? null,
      checkedInAt: d(v.checkedInAt) ?? null,
      checkedOutAt: d(v.checkedOutAt) ?? null,
    };
    await prisma.receptionVisitor.upsert({
      where: { id: v.id },
      update: data,
      create: { id: v.id, ...data },
    });
  }

  for (const a of appointments) {
    const data = {
      organizationId: a.organizationId,
      visitorName: a.visitorName,
      company: a.company ?? 'Independent',
      hostUserId: userByName.get(String(a.hostName).toLowerCase()) ?? null,
      hostName: a.hostName,
      location: a.location,
      purpose: a.purpose,
      scheduledAt: d(a.scheduledAt)!,
      timezone: a.timezone ?? 'Europe/London',
      status: a.status ?? 'confirmed',
    };
    await prisma.receptionAppointment.upsert({
      where: { id: a.id },
      update: data,
      create: { id: a.id, ...data },
    });
  }

  // Default reception settings for Meridian
  await prisma.receptionSettings.upsert({
    where: { organizationId: 'org_meridian' },
    update: {},
    create: {
      organizationId: 'org_meridian',
      requirePolicyAcknowledgement: true,
      hideSensitivePurposeOnLobby: true,
      requireHostApproval: false,
      badgePrefix: 'V',
      nextBadgeNumber: 205,
      retentionDays: 90,
      locations: ['London HQ · Lobby', 'London HQ · Floor 3', 'London HQ · Suite 4B', 'London HQ · Boardroom A', 'London HQ · Room 2'],
    },
  });
}
