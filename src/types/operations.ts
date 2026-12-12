// Reception
export type VisitorStatus =
  | "expected"
  | "awaiting_approval"
  | "checked_in"
  | "checked_out"
  | "declined"
  | "no_show";

export interface VisitorRecord {
  id: string;
  organizationId: string;
  visitorName: string;
  company: string;
  email: string;
  phone: string;
  hostName: string;
  hostDepartment: string;
  purpose: string;
  location: string;
  badgeCode?: string;
  policyAcknowledged: boolean;
  status: VisitorStatus;
  expectedAt?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
}

export interface AppointmentRecord {
  id: string;
  organizationId: string;
  visitorName: string;
  company: string;
  hostName: string;
  location: string;
  purpose: string;
  scheduledAt: string;
  timezone: string;
  status: "confirmed" | "rescheduled" | "cancelled" | "completed";
}

// Staff Tasks
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "todo" | "in_progress" | "blocked" | "in_review" | "completed" | "cancelled";

export interface StaffTaskChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface StaffTaskComment {
  id: string;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface StaffTaskActivity {
  id: string;
  actorName: string;
  summary: string;
  timestamp: string;
}

export interface StaffTaskRecord {
  id: string;
  organizationId: string;
  title: string;
  description: string;
  assigneeName: string;
  assigneeId: string;
  createdByName: string;
  department: string;
  category: string;
  priority: TaskPriority;
  status: TaskStatus;
  startAt: string;
  dueAt: string;
  progress: number;
  requiresReview: boolean;
  reviewNote?: string;
  relatedRecord?: {
    module: "crm" | "hr" | "equipment";
    label: string;
    href: string;
  };
  checklist: StaffTaskChecklistItem[];
  comments: StaffTaskComment[];
  activities: StaffTaskActivity[];
}

// Platform Super Admin
export interface PlatformPlanRecord {
  id: string;
  name: string;
  description: string;
  monthlyBasePrice: number;
  annualBasePrice: number;
  currency: string;
  includedModules: string[];
  seatLimit: number;
  storageLimitGb: number;
  visible: boolean;
  activeOrganizationsCount: number;
}
