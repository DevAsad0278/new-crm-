import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, AuditService, dateOnly, hasPermission, iso, num, parseDate, stripNull, TenantContext } from '../common';
import {
  CANDIDATE_STAGES,
  CreateCandidateDto,
  CreateFeedbackDto,
  CreateInterviewDto,
  CreateJobDto,
  UpdateCandidateDto,
  UpdateInterviewDto,
  UpdateJobDto,
  UpdateOfferDto,
} from './recruitment.dto';

const DISALLOWED_CANDIDATE_TRANSITIONS: Record<string, string[]> = {
  rejected: ['offer', 'hired'],
  hired: ['applied', 'screening'],
};

@Injectable()
export class RecruitmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private serializeJob(j: any) {
    return stripNull({
      id: j.id,
      organizationId: j.organizationId,
      title: j.title,
      department: j.department,
      location: j.location,
      employmentType: j.employmentType,
      hiringManager: j.hiringManager,
      status: j.status,
      applicantCount: j.applicantCount,
      openings: j.openings,
      publishedAt: dateOnly(j.publishedAt),
    });
  }

  private serializeCandidate(c: any, canReadRestricted: boolean) {
    const out: any = {
      id: c.id,
      organizationId: c.organizationId,
      jobId: c.jobId,
      jobTitle: c.jobTitle,
      name: c.name,
      email: c.email,
      phone: c.phone,
      stage: c.stage,
      source: c.source,
      appliedAt: dateOnly(c.appliedAt)!,
      resumeFileName: c.resumeFileName,
    };
    if (canReadRestricted) {
      if (c.feedback) {
        out.interviewerFeedback = c.feedback.map((fb: any) => ({
          interviewerName: fb.interviewerName,
          score: num(fb.score),
          recommendation: fb.recommendation,
          notes: fb.notes,
          submittedAt: dateOnly(fb.submittedAt)!,
        }));
      }
      if (c.offer) {
        out.offerSummary = {
          compensation: c.offer.compensation,
          startDate: dateOnly(c.offer.startDate)!,
          status: c.offer.status,
        };
      }
    }
    return stripNull(out);
  }

  private serializeInterview(iv: any) {
    return stripNull({
      id: iv.id,
      organizationId: iv.organizationId,
      candidateId: iv.candidateId,
      candidateName: iv.candidateName,
      jobTitle: iv.jobTitle,
      panel: iv.panel,
      scheduledAt: iso(iv.scheduledAt)!,
      timezone: iv.timezone,
      format: iv.format,
      status: iv.status,
    });
  }

  async listJobs(tenant: TenantContext) {
    const items = await this.prisma.jobOpening.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { createdAt: 'desc' },
    });
    return { items: items.map((j) => this.serializeJob(j)) };
  }

  async createJob(tenant: TenantContext, dto: CreateJobDto) {
    const status = dto.status ?? 'published';
    const job = await this.prisma.jobOpening.create({
      data: {
        organizationId: tenant.org.id,
        title: dto.title.trim(),
        department: dto.department?.trim() || 'Operations',
        location: dto.location?.trim() || 'London',
        employmentType: dto.employmentType ?? 'Full-time',
        hiringManager: dto.hiringManager?.trim() || tenant.user.name,
        status,
        applicantCount: 0,
        openings: dto.openings ?? 1,
        publishedAt: status === 'published' ? new Date() : null,
      },
    });
    await this.audit.logTenant(tenant, 'recruitment.job.created', job.id, { title: job.title, status: job.status });
    return { job: this.serializeJob(job) };
  }

  async getJob(tenant: TenantContext, id: string) {
    const canReadRestricted = hasPermission(tenant.membership.permissions, 'recruitment.feedback.read');
    const job = await this.prisma.jobOpening.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: {
        candidates: {
          include: { feedback: true, offer: true },
          orderBy: { appliedAt: 'desc' },
        },
      },
    });
    if (!job) throw ApiError.notFound('Job requisition not found.');
    return {
      job: this.serializeJob(job),
      candidates: job.candidates.map((c) => this.serializeCandidate(c, canReadRestricted)),
    };
  }

  async updateJob(tenant: TenantContext, id: string, dto: UpdateJobDto) {
    const existing = await this.prisma.jobOpening.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Job requisition not found.');

    const data: any = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.department !== undefined) data.department = dto.department.trim();
    if (dto.location !== undefined) data.location = dto.location.trim();
    if (dto.employmentType !== undefined) data.employmentType = dto.employmentType;
    if (dto.hiringManager !== undefined) data.hiringManager = dto.hiringManager.trim();
    if (dto.openings !== undefined) data.openings = dto.openings;
    if (dto.status !== undefined) {
      data.status = dto.status;
      if (dto.status === 'published' && !existing.publishedAt) {
        data.publishedAt = new Date();
      }
    }

    const job = await this.prisma.jobOpening.update({
      where: { id: existing.id },
      data,
    });
    await this.audit.logTenant(tenant, 'recruitment.job.updated', job.id, { status: job.status });
    return { job: this.serializeJob(job) };
  }

  async listCandidates(tenant: TenantContext, query?: { jobId?: string; stage?: string }) {
    const canReadRestricted = hasPermission(tenant.membership.permissions, 'recruitment.feedback.read');
    const where: any = { organizationId: tenant.org.id };
    if (query?.jobId) where.jobId = query.jobId;
    if (query?.stage) where.stage = query.stage;
    const items = await this.prisma.candidate.findMany({
      where,
      include: { feedback: true, offer: true },
      orderBy: { appliedAt: 'desc' },
    });
    return { items: items.map((c) => this.serializeCandidate(c, canReadRestricted)) };
  }

  async getCandidate(tenant: TenantContext, id: string) {
    const canReadRestricted = hasPermission(tenant.membership.permissions, 'recruitment.feedback.read');
    const candidate = await this.prisma.candidate.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: {
        feedback: { orderBy: { submittedAt: 'desc' } },
        offer: true,
      },
    });
    if (!candidate) throw ApiError.notFound('Candidate not found.');
    return { candidate: this.serializeCandidate(candidate, canReadRestricted) };
  }

  async createCandidate(tenant: TenantContext, dto: CreateCandidateDto) {
    const canReadRestricted = hasPermission(tenant.membership.permissions, 'recruitment.feedback.read');
    const job = await this.prisma.jobOpening.findFirst({
      where: { id: dto.jobId, organizationId: tenant.org.id },
    });
    if (!job) throw ApiError.notFound('Job requisition not found.');

    const candidate = await this.prisma.$transaction(async (tx) => {
      const created = await tx.candidate.create({
        data: {
          organizationId: tenant.org.id,
          jobId: job.id,
          jobTitle: job.title,
          name: dto.name.trim(),
          email: dto.email.trim(),
          phone: dto.phone?.trim() ?? '',
          stage: 'applied',
          source: dto.source?.trim() || 'Direct',
          appliedAt: new Date(),
          resumeFileName: dto.resumeFileName?.trim() || 'resume.pdf',
        },
        include: { feedback: true, offer: true },
      });
      await tx.jobOpening.update({
        where: { id: job.id },
        data: { applicantCount: { increment: 1 } },
      });
      return created;
    });

    await this.audit.logTenant(tenant, 'recruitment.candidate.created', candidate.id, {
      name: candidate.name,
      jobId: job.id,
    });
    return { candidate: this.serializeCandidate(candidate, canReadRestricted) };
  }

  async updateCandidate(tenant: TenantContext, id: string, dto: UpdateCandidateDto) {
    const canReadRestricted = hasPermission(tenant.membership.permissions, 'recruitment.feedback.read');
    const existing = await this.prisma.candidate.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Candidate not found.');

    if (dto.stage && dto.stage !== existing.stage) {
      const blocked = DISALLOWED_CANDIDATE_TRANSITIONS[existing.stage] ?? [];
      if (blocked.includes(dto.stage)) {
        throw ApiError.validation(`Cannot move candidate from ${existing.stage} to ${dto.stage}.`, {
          stage: `Invalid stage transition from ${existing.stage} to ${dto.stage}`,
        });
      }
    }

    const candidate = await this.prisma.$transaction(async (tx) => {
      if (dto.offer) {
        const startDate = parseDate(dto.offer.startDate);
        if (!startDate) throw ApiError.validation('Invalid offer startDate.', { startDate: 'Invalid date' });
        await tx.candidateOffer.upsert({
          where: { candidateId: existing.id },
          update: {
            compensation: dto.offer.compensation.trim(),
            startDate,
            status: dto.offer.status ?? 'pending',
          },
          create: {
            organizationId: tenant.org.id,
            candidateId: existing.id,
            compensation: dto.offer.compensation.trim(),
            startDate,
            status: dto.offer.status ?? 'pending',
          },
        });
      }
      return tx.candidate.update({
        where: { id: existing.id },
        data: {
          ...(dto.stage !== undefined ? { stage: dto.stage } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.resumeFileName !== undefined ? { resumeFileName: dto.resumeFileName.trim() } : {}),
        },
        include: { feedback: true, offer: true },
      });
    });

    await this.audit.logTenant(tenant, 'recruitment.candidate.updated', candidate.id, {
      stage: candidate.stage,
    });
    return { candidate: this.serializeCandidate(candidate, canReadRestricted) };
  }

  async addFeedback(tenant: TenantContext, candidateId: string, dto: CreateFeedbackDto) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { id: candidateId, organizationId: tenant.org.id },
    });
    if (!candidate) throw ApiError.notFound('Candidate not found.');

    const fb = await this.prisma.candidateFeedback.create({
      data: {
        organizationId: tenant.org.id,
        candidateId: candidate.id,
        interviewerName: tenant.user.name,
        score: dto.score,
        recommendation: dto.recommendation,
        notes: dto.notes.trim(),
        submittedAt: new Date(),
      },
    });
    await this.audit.logTenant(tenant, 'recruitment.feedback.submitted', candidate.id, {
      recommendation: fb.recommendation,
    });
    return {
      feedback: {
        interviewerName: fb.interviewerName,
        score: num(fb.score),
        recommendation: fb.recommendation,
        notes: fb.notes,
        submittedAt: dateOnly(fb.submittedAt)!,
      },
    };
  }

  async listInterviews(tenant: TenantContext) {
    const items = await this.prisma.interview.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { scheduledAt: 'asc' },
    });
    return { items: items.map((i) => this.serializeInterview(i)) };
  }

  async createInterview(tenant: TenantContext, dto: CreateInterviewDto) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { id: dto.candidateId, organizationId: tenant.org.id },
    });
    if (!candidate) throw ApiError.notFound('Candidate not found.');
    const scheduledAt = parseDate(dto.scheduledAt);
    if (!scheduledAt) throw ApiError.validation('Invalid scheduledAt timestamp.', { scheduledAt: 'Invalid date' });

    const interview = await this.prisma.$transaction(async (tx) => {
      const iv = await tx.interview.create({
        data: {
          organizationId: tenant.org.id,
          candidateId: candidate.id,
          candidateName: candidate.name,
          jobTitle: candidate.jobTitle,
          panel: dto.panel,
          scheduledAt,
          timezone: dto.timezone ?? tenant.org.timezone ?? 'UTC',
          format: dto.format ?? 'Video',
          status: 'scheduled',
        },
      });
      if (candidate.stage === 'applied' || candidate.stage === 'screening') {
        await tx.candidate.update({ where: { id: candidate.id }, data: { stage: 'interview' } });
      }
      return iv;
    });

    await this.audit.logTenant(tenant, 'recruitment.interview.scheduled', interview.id, {
      candidateId: candidate.id,
    });
    return { interview: this.serializeInterview(interview) };
  }

  async updateInterview(tenant: TenantContext, id: string, dto: UpdateInterviewDto) {
    const existing = await this.prisma.interview.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!existing) throw ApiError.notFound('Interview not found.');

    const data: any = {};
    if (dto.panel !== undefined) data.panel = dto.panel;
    if (dto.timezone !== undefined) data.timezone = dto.timezone;
    if (dto.format !== undefined) data.format = dto.format;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.scheduledAt !== undefined) {
      const parsed = parseDate(dto.scheduledAt);
      if (!parsed) throw ApiError.validation('Invalid scheduledAt timestamp.', { scheduledAt: 'Invalid date' });
      data.scheduledAt = parsed;
      if (!dto.status) data.status = 'rescheduled';
    }

    const interview = await this.prisma.interview.update({ where: { id: existing.id }, data });
    await this.audit.logTenant(tenant, 'recruitment.interview.updated', interview.id, { status: interview.status });
    return { interview: this.serializeInterview(interview) };
  }

  async listOffers(tenant: TenantContext) {
    const canReadRestricted = hasPermission(tenant.membership.permissions, 'recruitment.feedback.read');
    const candidates = await this.prisma.candidate.findMany({
      where: {
        organizationId: tenant.org.id,
        OR: [{ stage: 'offer' }, { offer: { isNot: null } }],
      },
      include: { offer: true },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      items: candidates.map((c) =>
        stripNull({
          id: c.id,
          organizationId: c.organizationId,
          candidateId: c.id,
          candidateName: c.name,
          jobTitle: c.jobTitle,
          stage: c.stage,
          status: c.offer?.status ?? 'pending',
          startDate: c.offer ? dateOnly(c.offer.startDate) : undefined,
          compensation: canReadRestricted ? c.offer?.compensation : undefined,
        }),
      ),
    };
  }

  async updateOffer(tenant: TenantContext, candidateId: string, dto: UpdateOfferDto) {
    const canReadRestricted = hasPermission(tenant.membership.permissions, 'recruitment.feedback.read');
    const candidate = await this.prisma.candidate.findFirst({
      where: { id: candidateId, organizationId: tenant.org.id },
      include: { offer: true },
    });
    if (!candidate) throw ApiError.notFound('Candidate not found.');

    const startDate = dto.startDate ? parseDate(dto.startDate) : candidate.offer?.startDate ?? new Date();
    if (!startDate) throw ApiError.validation('Invalid startDate.', { startDate: 'Invalid date' });

    const offer = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.candidateOffer.upsert({
        where: { candidateId: candidate.id },
        update: {
          ...(dto.compensation !== undefined ? { compensation: dto.compensation.trim() } : {}),
          ...(dto.startDate !== undefined ? { startDate } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        create: {
          organizationId: tenant.org.id,
          candidateId: candidate.id,
          compensation: dto.compensation?.trim() ?? 'TBD',
          startDate,
          status: dto.status ?? 'pending',
        },
      });
      if (dto.status === 'accepted') {
        await tx.candidate.update({ where: { id: candidate.id }, data: { stage: 'hired' } });
      }
      return saved;
    });

    await this.audit.logTenant(tenant, 'recruitment.offer.updated', candidate.id, { status: offer.status });
    return {
      offer: stripNull({
        id: offer.id,
        candidateId: offer.candidateId,
        status: offer.status,
        startDate: dateOnly(offer.startDate)!,
        compensation: canReadRestricted ? offer.compensation : undefined,
      }),
    };
  }

  async getReports(tenant: TenantContext) {
    const [jobs, candidates, interviews, offers] = await Promise.all([
      this.prisma.jobOpening.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.candidate.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.interview.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.candidateOffer.findMany({ where: { organizationId: tenant.org.id } }),
    ]);

    const byStage = CANDIDATE_STAGES.map((stage) => ({
      stage,
      count: candidates.filter((c) => c.stage === stage).length,
    }));

    const deptMap = new Map<string, { openJobs: number; applicants: number }>();
    for (const j of jobs) {
      const cur = deptMap.get(j.department) ?? { openJobs: 0, applicants: 0 };
      if (j.status === 'published') cur.openJobs += 1;
      cur.applicants += j.applicantCount;
      deptMap.set(j.department, cur);
    }

    return {
      totalJobs: jobs.length,
      publishedJobs: jobs.filter((j) => j.status === 'published').length,
      totalCandidates: candidates.length,
      totalInterviews: interviews.length,
      upcomingInterviews: interviews.filter((i) => i.status === 'scheduled').length,
      offersPending: offers.filter((o) => o.status === 'pending').length,
      offersAccepted: offers.filter((o) => o.status === 'accepted').length,
      byStage,
      byDepartment: Array.from(deptMap.entries()).map(([department, v]) => ({ department, ...v })),
    };
  }
}
