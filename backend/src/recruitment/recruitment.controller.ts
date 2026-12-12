import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Perm, RequireModule, Tenant, TenantContext, TenantGuard } from '../common';
import {
  CreateCandidateDto,
  CreateFeedbackDto,
  CreateInterviewDto,
  CreateJobDto,
  UpdateCandidateDto,
  UpdateInterviewDto,
  UpdateJobDto,
  UpdateOfferDto,
} from './recruitment.dto';
import { RecruitmentService } from './recruitment.service';

@Controller('organizations/:org/recruitment')
@UseGuards(TenantGuard)
@RequireModule('recruitment')
@Perm('recruitment.job.read')
export class RecruitmentController {
  constructor(private readonly recruitment: RecruitmentService) {}

  @Get('jobs')
  listJobs(@Tenant() tenant: TenantContext) {
    return this.recruitment.listJobs(tenant);
  }

  @Post('jobs')
  @Perm('recruitment.job.manage')
  createJob(@Tenant() tenant: TenantContext, @Body() dto: CreateJobDto) {
    return this.recruitment.createJob(tenant, dto);
  }

  @Get('jobs/:id')
  getJob(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.recruitment.getJob(tenant, id);
  }

  @Patch('jobs/:id')
  @Perm('recruitment.job.manage')
  updateJob(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateJobDto) {
    return this.recruitment.updateJob(tenant, id, dto);
  }

  @Get('candidates')
  listCandidates(@Tenant() tenant: TenantContext, @Query('jobId') jobId?: string, @Query('stage') stage?: string) {
    return this.recruitment.listCandidates(tenant, { jobId, stage });
  }

  @Post('candidates')
  @Perm('recruitment.job.manage')
  createCandidate(@Tenant() tenant: TenantContext, @Body() dto: CreateCandidateDto) {
    return this.recruitment.createCandidate(tenant, dto);
  }

  @Get('candidates/:id')
  getCandidate(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.recruitment.getCandidate(tenant, id);
  }

  @Patch('candidates/:id')
  @Perm('recruitment.job.manage')
  updateCandidate(
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body() dto: UpdateCandidateDto,
  ) {
    return this.recruitment.updateCandidate(tenant, id, dto);
  }

  @Post('candidates/:id/feedback')
  @Perm('recruitment.job.manage')
  addFeedback(
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body() dto: CreateFeedbackDto,
  ) {
    return this.recruitment.addFeedback(tenant, id, dto);
  }

  @Get('interviews')
  listInterviews(@Tenant() tenant: TenantContext) {
    return this.recruitment.listInterviews(tenant);
  }

  @Post('interviews')
  @Perm('recruitment.job.manage')
  createInterview(@Tenant() tenant: TenantContext, @Body() dto: CreateInterviewDto) {
    return this.recruitment.createInterview(tenant, dto);
  }

  @Patch('interviews/:id')
  @Perm('recruitment.job.manage')
  updateInterview(
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body() dto: UpdateInterviewDto,
  ) {
    return this.recruitment.updateInterview(tenant, id, dto);
  }

  @Get('offers')
  listOffers(@Tenant() tenant: TenantContext) {
    return this.recruitment.listOffers(tenant);
  }

  @Patch('offers/:candidateId')
  @Perm('recruitment.job.manage')
  updateOffer(
    @Tenant() tenant: TenantContext,
    @Param('candidateId') candidateId: string,
    @Body() dto: UpdateOfferDto,
  ) {
    return this.recruitment.updateOffer(tenant, candidateId, dto);
  }

  @Get('reports')
  getReports(@Tenant() tenant: TenantContext) {
    return this.recruitment.getReports(tenant);
  }
}
