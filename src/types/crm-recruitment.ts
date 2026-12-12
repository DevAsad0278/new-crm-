export type LeadStage = "new" | "contacted" | "qualified" | "proposal" | "won" | "lost";

export interface CrmLeadRecord {
  id: string;
  organizationId: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  source: "Inbound Web" | "Referral" | "Partner" | "Outbound" | "Event";
  ownerName: string;
  stage: LeadStage;
  priority: "low" | "medium" | "high";
  estimatedValue: number;
  currency: string;
  lastActivityAt: string;
  nextFollowUpAt: string;
  notes: { id: string; authorName: string; body: string; createdAt: string }[];
  stageHistory: { stage: LeadStage; changedBy: string; changedAt: string }[];
}

export interface CrmContactRecord {
  id: string;
  organizationId: string;
  name: string;
  role: string;
  company: string;
  email: string;
  phone: string;
  ownerName: string;
  status: "active" | "inactive";
}

export interface CrmCompanyRecord {
  id: string;
  organizationId: string;
  name: string;
  industry: string;
  website: string;
  accountOwner: string;
  openDeals: number;
  totalPipelineValue: number;
  currency: string;
}

export interface CrmActivityRecord {
  id: string;
  organizationId: string;
  type: "call" | "email" | "meeting" | "note";
  subject: string;
  leadName: string;
  ownerName: string;
  dueAt: string;
  status: "overdue" | "due_today" | "upcoming" | "completed";
}

// Recruitment
export type CandidateStage = "applied" | "screening" | "interview" | "offer" | "hired" | "rejected";

export interface JobOpeningRecord {
  id: string;
  organizationId: string;
  title: string;
  department: string;
  location: string;
  employmentType: "Full-time" | "Contract" | "Part-time";
  hiringManager: string;
  status: "draft" | "published" | "paused" | "closed";
  applicantCount: number;
  openings: number;
  publishedAt?: string;
}

export interface CandidateRecord {
  id: string;
  organizationId: string;
  jobId: string;
  jobTitle: string;
  name: string;
  email: string;
  phone: string;
  stage: CandidateStage;
  source: string;
  appliedAt: string;
  resumeFileName: string;
  interviewerFeedback?: {
    interviewerName: string;
    score: number;
    recommendation: "Strong Hire" | "Hire" | "Hold" | "No Hire";
    notes: string;
    submittedAt: string;
  }[];
  offerSummary?: {
    compensation: string;
    startDate: string;
    status: "pending" | "accepted" | "declined";
  };
}

export interface InterviewRecord {
  id: string;
  organizationId: string;
  candidateId: string;
  candidateName: string;
  jobTitle: string;
  panel: string[];
  scheduledAt: string;
  timezone: string;
  format: "Video" | "On-site";
  status: "scheduled" | "completed" | "rescheduled" | "cancelled";
}
