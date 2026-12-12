export type ModuleKey =
  | "hr"
  | "payroll"
  | "crm"
  | "lms"
  | "recruitment"
  | "equipment"
  | "reception"
  | "staff_tasks"
  | "finance";

export type EntitlementStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "suspended"
  | "expired"
  | "cancelled";

export type OrganizationStatus = "active" | "suspended";

export type OrganizationType = "business" | "education" | "other";

export interface OrganizationSummary {
  id: string;
  slug: string;
  name: string;
  legalName?: string;
  industry: string;
  orgType: OrganizationType;
  country: string;
  timezone: string;
  locale: string;
  currency: string;
  dateFormat: string;
  status: OrganizationStatus;
  logoText?: string;
  createdAt: string;
  lastActivityAt: string;
  ownerName: string;
  ownerEmail: string;
  seatCount: number;
  seatLimit: number;
  storageUsedGb: number;
  storageLimitGb: number;
  studentCount?: number;
  studentLimit?: number;
}

export interface ModuleEntitlement {
  module: ModuleKey;
  status: EntitlementStatus;
  expiresAt?: string;
  trialEndsAt?: string;
  limits?: Record<string, number>;
}

export interface CurrentMembership {
  organizationId: string;
  userId: string;
  roles: string[];
  permissions: string[];
  departmentIds?: string[];
  lmsRole?: "admin" | "trainer" | "student";
  tasksRole?: "admin" | "manager" | "staff" | "observer";
  receptionRole?: "admin" | "receptionist" | "manager" | "host" | "security";
  hrRole?: "admin" | "manager" | "employee";
}

export interface CurrentWorkspaceContext {
  organization: OrganizationSummary;
  membership: CurrentMembership;
  entitlements: ModuleEntitlement[];
  subscription: SubscriptionDetail;
  isDemo: boolean;
}

export interface UserOrganizationMembershipSummary {
  organizationId: string;
  slug: string;
  name: string;
  industry: string;
  status: OrganizationStatus;
  roles: string[];
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  title: string;
  avatarInitials: string;
  isPlatformAdmin: boolean;
  emailVerified: boolean;
  memberships: UserOrganizationMembershipSummary[];
}

export interface OrgMemberRecord {
  id: string;
  userId: string;
  organizationId: string;
  name: string;
  email: string;
  title: string;
  department: string;
  departmentId: string;
  roles: string[];
  roleIds: string[];
  status: "active" | "deactivated";
  joinedAt: string;
  lastActiveAt: string;
}

export interface RoleDefinition {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
  inheritedPermissions?: string[];
  memberCount: number;
}

export interface InvitationRecord {
  id: string;
  organizationId: string;
  email: string;
  invitedByName: string;
  roles: string[];
  department?: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  sentAt: string;
  expiresAt: string;
  token: string;
}

export interface SubscriptionDetail {
  id: string;
  organizationId: string;
  planId: string;
  planName: string;
  status: EntitlementStatus;
  billingInterval: "monthly" | "annual";
  currency: string;
  monthlyTotal: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  modules: ModuleEntitlement[];
  limits: {
    seats: number;
    students?: number;
    storageGb: number;
  };
}

export interface SubscriptionChangePreview {
  currentPlanName: string;
  proposedPlanName: string;
  currentModules: ModuleKey[];
  proposedModules: ModuleKey[];
  billingInterval: "monthly" | "annual";
  currency: string;
  proratedChargeNow: number;
  nextInvoiceTotal: number;
  effectiveDate: string;
  limitChanges: string[];
}

export interface SubscriptionChangeRequest {
  id: string;
  subscriptionId: string;
  requestedById?: string;
  requestedByName: string;
  planId: string;
  modules: ModuleKey[];
  billingInterval: "monthly" | "annual";
  status: "pending" | "applied" | "rejected";
  note?: string;
  createdAt: string;
  resolvedAt?: string;
  organizationId?: string;
  organizationName?: string;
  planName?: string;
}

export interface BillingInvoice {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  issuedAt: string;
  dueAt: string;
  amount: number;
  currency: string;
  status: "paid" | "open" | "failed" | "void";
  description: string;
}

export interface NotificationItem {
  id: string;
  organizationId: string;
  title: string;
  message: string;
  category: "system" | "hr" | "payroll" | "crm" | "lms" | "reception" | "staff_tasks" | "finance" | "billing";
  read: boolean;
  createdAt: string;
  href?: string;
}

export interface AuditEvent {
  id: string;
  organizationId?: string;
  organizationName?: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  target: string;
  outcome: "success" | "denied" | "failed";
  correlationId: string;
  timestamp: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type ApiErrorCode =
  | "UNAUTHENTICATED"
  | "ACCESS_DENIED"
  | "MODULE_NOT_SUBSCRIBED"
  | "MODULE_SUSPENDED"
  | "TENANT_NOT_FOUND"
  | "TENANT_SUSPENDED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "SERVER_ERROR";

export interface ApiErrorPayload {
  code: ApiErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
  correlationId?: string;
}
