import {
  DEMO_AUDIT_EVENTS,
  DEMO_INVITATIONS,
  DEMO_INVOICES,
  DEMO_MEMBERSHIPS,
  DEMO_NOTIFICATIONS,
  DEMO_ORGANIZATIONS,
  DEMO_ORG_MEMBERS,
  DEMO_PLATFORM_PLANS,
  DEMO_ROLES,
  DEMO_SUBSCRIPTIONS,
  DEMO_USERS,
} from "@/mocks/fixtures/core";
import {
  DEMO_ATTENDANCE,
  DEMO_CANDIDATES,
  DEMO_CRM_ACTIVITIES,
  DEMO_CRM_COMPANIES,
  DEMO_CRM_CONTACTS,
  DEMO_CRM_LEADS,
  DEMO_DEDUCTIONS,
  DEMO_DEPARTMENTS,
  DEMO_DESIGNATIONS,
  DEMO_EMPLOYEES,
  DEMO_HR_DOCUMENTS,
  DEMO_INTERVIEWS,
  DEMO_JOBS,
  DEMO_LEAVE_BALANCES,
  DEMO_LEAVE_REQUESTS,
  DEMO_PAYROLL_RUNS,
  DEMO_PAYSLIPS,
  DEMO_PERFORMANCE,
  DEMO_SALARY_STRUCTURES,
  DEMO_SHIFTS,
} from "@/mocks/fixtures/modules-1";
import {
  DEMO_ANNOUNCEMENTS,
  DEMO_APPOINTMENTS,
  DEMO_ASSESSMENTS,
  DEMO_ASSETS,
  DEMO_BATCHES,
  DEMO_CERTIFICATES,
  DEMO_COURSES,
  DEMO_FINANCE_ACCOUNTS,
  DEMO_FINANCE_BUDGETS,
  DEMO_FINANCE_EXPENSES,
  DEMO_FINANCE_INVOICES,
  DEMO_FINANCE_TRANSACTIONS,
  DEMO_FINANCE_VENDORS,
  DEMO_MAINTENANCE,
  DEMO_STAFF_TASKS,
  DEMO_VISITORS,
} from "@/mocks/fixtures/modules-2";
import type {
  AuditEvent,
  BillingInvoice,
  CurrentMembership,
  InvitationRecord,
  NotificationItem,
  OrganizationSummary,
  OrgMemberRecord,
  RoleDefinition,
  SessionUser,
  SubscriptionDetail,
} from "@/types/core";
import type {
  AttendanceRecord,
  DeductionRuleRecord,
  DepartmentRecord,
  DesignationRecord,
  EmployeeRecord,
  HRDocumentRecord,
  LeaveBalance,
  LeaveRequestRecord,
  PayrollRunRecord,
  PayslipRecord,
  PerformanceReviewRecord,
  SalaryStructureRecord,
  ShiftRecord,
} from "@/types/hr-payroll";
import type {
  CandidateRecord,
  CrmActivityRecord,
  CrmCompanyRecord,
  CrmContactRecord,
  CrmLeadRecord,
  InterviewRecord,
  JobOpeningRecord,
} from "@/types/crm-recruitment";
import type {
  LmsAnnouncementRecord,
  LmsAssessmentRecord,
  LmsBatchRecord,
  LmsCertificateRecord,
  LmsCourseRecord,
} from "@/types/lms";
import type {
  AssetRecord,
  FinanceAccountRecord,
  FinanceBudgetRecord,
  FinanceExpenseRecord,
  FinanceInvoiceRecord,
  FinanceTransactionRecord,
  FinanceVendorRecord,
  MaintenanceRecord,
} from "@/types/equipment-finance";
import type {
  AppointmentRecord,
  PlatformPlanRecord,
  StaffTaskRecord,
  VisitorRecord,
} from "@/types/operations";

export interface DemoStore {
  organizations: OrganizationSummary[];
  users: (SessionUser & { demoCategory: string })[];
  memberships: Record<string, CurrentMembership>;
  subscriptions: Record<string, SubscriptionDetail>;
  members: OrgMemberRecord[];
  roles: RoleDefinition[];
  invitations: InvitationRecord[];
  invoices: BillingInvoice[];
  notifications: NotificationItem[];
  auditEvents: AuditEvent[];
  plans: PlatformPlanRecord[];
  employees: EmployeeRecord[];
  departments: DepartmentRecord[];
  designations: DesignationRecord[];
  attendance: AttendanceRecord[];
  leaveBalances: LeaveBalance[];
  leaveRequests: LeaveRequestRecord[];
  shifts: ShiftRecord[];
  performance: PerformanceReviewRecord[];
  hrDocuments: HRDocumentRecord[];
  salaryStructures: SalaryStructureRecord[];
  payrollRuns: PayrollRunRecord[];
  payslips: PayslipRecord[];
  deductions: DeductionRuleRecord[];
  crmLeads: CrmLeadRecord[];
  crmContacts: CrmContactRecord[];
  crmCompanies: CrmCompanyRecord[];
  crmActivities: CrmActivityRecord[];
  jobs: JobOpeningRecord[];
  candidates: CandidateRecord[];
  interviews: InterviewRecord[];
  courses: LmsCourseRecord[];
  batches: LmsBatchRecord[];
  assessments: LmsAssessmentRecord[];
  certificates: LmsCertificateRecord[];
  announcements: LmsAnnouncementRecord[];
  assets: AssetRecord[];
  maintenance: MaintenanceRecord[];
  visitors: VisitorRecord[];
  appointments: AppointmentRecord[];
  staffTasks: StaffTaskRecord[];
  financeAccounts: FinanceAccountRecord[];
  financeInvoices: FinanceInvoiceRecord[];
  financeExpenses: FinanceExpenseRecord[];
  financeVendors: FinanceVendorRecord[];
  financeBudgets: FinanceBudgetRecord[];
  financeTransactions: FinanceTransactionRecord[];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function createInitialStore(): DemoStore {
  return {
    organizations: clone(DEMO_ORGANIZATIONS),
    users: clone(DEMO_USERS),
    memberships: clone(DEMO_MEMBERSHIPS),
    subscriptions: clone(DEMO_SUBSCRIPTIONS),
    members: clone(DEMO_ORG_MEMBERS),
    roles: clone(DEMO_ROLES),
    invitations: clone(DEMO_INVITATIONS),
    invoices: clone(DEMO_INVOICES),
    notifications: clone(DEMO_NOTIFICATIONS),
    auditEvents: clone(DEMO_AUDIT_EVENTS),
    plans: clone(DEMO_PLATFORM_PLANS),
    employees: clone(DEMO_EMPLOYEES),
    departments: clone(DEMO_DEPARTMENTS),
    designations: clone(DEMO_DESIGNATIONS),
    attendance: clone(DEMO_ATTENDANCE),
    leaveBalances: clone(DEMO_LEAVE_BALANCES),
    leaveRequests: clone(DEMO_LEAVE_REQUESTS),
    shifts: clone(DEMO_SHIFTS),
    performance: clone(DEMO_PERFORMANCE),
    hrDocuments: clone(DEMO_HR_DOCUMENTS),
    salaryStructures: clone(DEMO_SALARY_STRUCTURES),
    payrollRuns: clone(DEMO_PAYROLL_RUNS),
    payslips: clone(DEMO_PAYSLIPS),
    deductions: clone(DEMO_DEDUCTIONS),
    crmLeads: clone(DEMO_CRM_LEADS),
    crmContacts: clone(DEMO_CRM_CONTACTS),
    crmCompanies: clone(DEMO_CRM_COMPANIES),
    crmActivities: clone(DEMO_CRM_ACTIVITIES),
    jobs: clone(DEMO_JOBS),
    candidates: clone(DEMO_CANDIDATES),
    interviews: clone(DEMO_INTERVIEWS),
    courses: clone(DEMO_COURSES),
    batches: clone(DEMO_BATCHES),
    assessments: clone(DEMO_ASSESSMENTS),
    certificates: clone(DEMO_CERTIFICATES),
    announcements: clone(DEMO_ANNOUNCEMENTS),
    assets: clone(DEMO_ASSETS),
    maintenance: clone(DEMO_MAINTENANCE),
    visitors: clone(DEMO_VISITORS),
    appointments: clone(DEMO_APPOINTMENTS),
    staffTasks: clone(DEMO_STAFF_TASKS),
    financeAccounts: clone(DEMO_FINANCE_ACCOUNTS),
    financeInvoices: clone(DEMO_FINANCE_INVOICES),
    financeExpenses: clone(DEMO_FINANCE_EXPENSES),
    financeVendors: clone(DEMO_FINANCE_VENDORS),
    financeBudgets: clone(DEMO_FINANCE_BUDGETS),
    financeTransactions: clone(DEMO_FINANCE_TRANSACTIONS),
  };
}

const globalForDemo = globalThis as unknown as { __veridianDemoStore?: DemoStore };

export function getDemoStore(): DemoStore {
  if (!globalForDemo.__veridianDemoStore) {
    globalForDemo.__veridianDemoStore = createInitialStore();
  }
  return globalForDemo.__veridianDemoStore;
}

export function resetDemoStore(): DemoStore {
  globalForDemo.__veridianDemoStore = createInitialStore();
  return globalForDemo.__veridianDemoStore;
}

export function appendAuditEvent(
  store: DemoStore,
  event: Omit<AuditEvent, "id" | "correlationId" | "timestamp">
): void {
  store.auditEvents.unshift({
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    correlationId: `corr_${Math.random().toString(36).slice(2, 10)}`,
    timestamp: new Date().toISOString(),
    ...event,
  });
}
