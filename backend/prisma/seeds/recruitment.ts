import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

export default async function seed(prisma: PrismaClient) {
  for (const j of loadSeed<any[]>('jobs')) {
    await prisma.jobOpening.upsert({
      where: { id: j.id },
      update: {
        organizationId: j.organizationId,
        title: j.title,
        department: j.department,
        location: j.location,
        employmentType: j.employmentType ?? 'Full-time',
        hiringManager: j.hiringManager,
        status: j.status ?? 'draft',
        applicantCount: Number(j.applicantCount ?? 0),
        openings: Number(j.openings ?? 1),
        publishedAt: d(j.publishedAt) ?? null,
      },
      create: {
        id: j.id,
        organizationId: j.organizationId,
        title: j.title,
        department: j.department,
        location: j.location,
        employmentType: j.employmentType ?? 'Full-time',
        hiringManager: j.hiringManager,
        status: j.status ?? 'draft',
        applicantCount: Number(j.applicantCount ?? 0),
        openings: Number(j.openings ?? 1),
        publishedAt: d(j.publishedAt) ?? null,
      },
    });
  }

  for (const c of loadSeed<any[]>('candidates')) {
    await prisma.candidate.upsert({
      where: { id: c.id },
      update: {
        organizationId: c.organizationId,
        jobId: c.jobId,
        jobTitle: c.jobTitle,
        name: c.name,
        email: c.email,
        phone: c.phone ?? '',
        stage: c.stage ?? 'applied',
        source: c.source ?? 'Direct',
        appliedAt: d(c.appliedAt) ?? new Date(),
        resumeFileName: c.resumeFileName ?? '',
      },
      create: {
        id: c.id,
        organizationId: c.organizationId,
        jobId: c.jobId,
        jobTitle: c.jobTitle,
        name: c.name,
        email: c.email,
        phone: c.phone ?? '',
        stage: c.stage ?? 'applied',
        source: c.source ?? 'Direct',
        appliedAt: d(c.appliedAt) ?? new Date(),
        resumeFileName: c.resumeFileName ?? '',
      },
    });

    for (const [idx, fb] of (c.interviewerFeedback ?? []).entries()) {
      const fbId = `${c.id}_fb_${idx}`;
      await prisma.candidateFeedback.upsert({
        where: { id: fbId },
        update: {
          interviewerName: fb.interviewerName,
          score: Number(fb.score),
          recommendation: fb.recommendation,
          notes: fb.notes,
        },
        create: {
          id: fbId,
          organizationId: c.organizationId,
          candidateId: c.id,
          interviewerName: fb.interviewerName,
          score: Number(fb.score),
          recommendation: fb.recommendation,
          notes: fb.notes,
          submittedAt: d(fb.submittedAt) ?? new Date(),
        },
      });
    }

    if (c.offerSummary) {
      await prisma.candidateOffer.upsert({
        where: { candidateId: c.id },
        update: {
          compensation: c.offerSummary.compensation,
          startDate: d(c.offerSummary.startDate) ?? new Date(),
          status: c.offerSummary.status ?? 'pending',
        },
        create: {
          organizationId: c.organizationId,
          candidateId: c.id,
          compensation: c.offerSummary.compensation,
          startDate: d(c.offerSummary.startDate) ?? new Date(),
          status: c.offerSummary.status ?? 'pending',
        },
      });
    }
  }

  for (const iv of loadSeed<any[]>('interviews')) {
    await prisma.interview.upsert({
      where: { id: iv.id },
      update: {
        organizationId: iv.organizationId,
        candidateId: iv.candidateId,
        candidateName: iv.candidateName,
        jobTitle: iv.jobTitle,
        panel: iv.panel ?? [],
        scheduledAt: d(iv.scheduledAt) ?? new Date(),
        timezone: iv.timezone ?? 'UTC',
        format: iv.format ?? 'Video',
        status: iv.status ?? 'scheduled',
      },
      create: {
        id: iv.id,
        organizationId: iv.organizationId,
        candidateId: iv.candidateId,
        candidateName: iv.candidateName,
        jobTitle: iv.jobTitle,
        panel: iv.panel ?? [],
        scheduledAt: d(iv.scheduledAt) ?? new Date(),
        timezone: iv.timezone ?? 'UTC',
        format: iv.format ?? 'Video',
        status: iv.status ?? 'scheduled',
      },
    });
  }
}
