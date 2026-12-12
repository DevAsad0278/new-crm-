import type { CurrentMembership, EntitlementStatus, ModuleEntitlement, ModuleKey } from "@/types/core";
import { hasAnyPermission } from "@/lib/permissions";

export interface ModuleNavItem {
  label: string;
  path: string;
  requiredPermissions?: string[];
}

export interface ModuleCatalogDefinition {
  key: ModuleKey;
  name: string;
  shortName: string;
  category: "People & Pay" | "Revenue & Hiring" | "Learning" | "Operations & Finance";
  description: string;
  basePath: string;
  monthlyPriceUsd: number;
  includedFeatures: string[];
  personas: string[];
  readPermissions: string[];
  navItems: ModuleNavItem[];
}

export const MODULE_CATALOG: ModuleCatalogDefinition[] = [
  {
    key: "hr",
    name: "Human Resources",
    shortName: "HR",
    category: "People & Pay",
    description: "Employee directory, attendance tracking, leave approvals, shifts, performance reviews, and HR documents.",
    basePath: "/hr",
    monthlyPriceUsd: 49,
    includedFeatures: ["Employee profiles & privacy masking", "Attendance & exception workflow", "Leave balances & approval queue", "Shifts, documents & performance"],
    personas: ["HR Admin", "HR Manager", "Employee"],
    readPermissions: ["hr.employee.read"],
    navItems: [
      { label: "Overview", path: "/hr" },
      { label: "Employees", path: "/hr/employees" },
      { label: "Departments", path: "/hr/departments" },
      { label: "Designations", path: "/hr/designations" },
      { label: "Attendance", path: "/hr/attendance" },
      { label: "Leaves", path: "/hr/leaves" },
      { label: "Shifts", path: "/hr/shifts" },
      { label: "Performance", path: "/hr/performance" },
      { label: "Documents", path: "/hr/documents" },
      { label: "Reports", path: "/hr/reports" },
    ],
  },
  {
    key: "payroll",
    name: "Payroll",
    shortName: "Payroll",
    category: "People & Pay",
    description: "Salary structures, server-calculated payroll runs, multi-step approval, statutory deductions, and employee payslips.",
    basePath: "/payroll",
    monthlyPriceUsd: 59,
    includedFeatures: ["Salary structures & grades", "8-step payroll run approval", "Server-calculated gross & net totals", "Self-service payslip release"],
    personas: ["Payroll Admin", "Payroll Manager", "Employee"],
    readPermissions: ["payroll.read", "payroll.payslip.self"],
    navItems: [
      { label: "Overview", path: "/payroll", requiredPermissions: ["payroll.read"] },
      { label: "Salary Structures", path: "/payroll/salary-structures", requiredPermissions: ["payroll.read"] },
      { label: "Payroll Runs", path: "/payroll/runs", requiredPermissions: ["payroll.read"] },
      { label: "Payslips", path: "/payroll/payslips" },
      { label: "Deductions", path: "/payroll/deductions", requiredPermissions: ["payroll.read"] },
      { label: "Reports", path: "/payroll/reports", requiredPermissions: ["payroll.read"] },
    ],
  },
  {
    key: "crm",
    name: "CRM & Pipeline",
    shortName: "CRM",
    category: "Revenue & Hiring",
    description: "Lead management, contacts, accounts, interactive Kanban pipeline, follow-up tasks, and sales automation.",
    basePath: "/crm",
    monthlyPriceUsd: 49,
    includedFeatures: ["Kanban & table deal pipeline", "Lead qualification & stage history", "Contacts, companies & tasks", "Follow-up reminders & routing"],
    personas: ["CRM Admin", "Sales Manager", "Sales Agent"],
    readPermissions: ["crm.lead.read"],
    navItems: [
      { label: "Overview", path: "/crm" },
      { label: "Leads", path: "/crm/leads" },
      { label: "Pipeline", path: "/crm/pipeline" },
      { label: "Contacts", path: "/crm/contacts" },
      { label: "Companies", path: "/crm/companies" },
      { label: "Tasks", path: "/crm/tasks" },
      { label: "Activities", path: "/crm/activities" },
      { label: "Reports", path: "/crm/reports" },
      { label: "Automation", path: "/crm/automation", requiredPermissions: ["crm.automation.manage"] },
    ],
  },
  {
    key: "lms",
    name: "Learning Management (LMS)",
    shortName: "LMS",
    category: "Learning",
    description: "Distinct Admin, Trainer, and Student experiences with courses, recorded lessons, quizzes, assignments, and certificates.",
    basePath: "/lms",
    monthlyPriceUsd: 79,
    includedFeatures: ["Role-adaptive Admin / Trainer / Student UI", "Recorded lesson player & transcripts", "Timed quizzes, assignments & rubrics", "Batches & verifiable certificates"],
    personas: ["LMS Admin", "Trainer", "Student"],
    readPermissions: ["lms.course.read"],
    navItems: [
      { label: "Overview", path: "/lms" },
      { label: "My Learning", path: "/lms/my-learning" },
      { label: "Courses", path: "/lms/courses" },
      { label: "Assessments", path: "/lms/assessments" },
      { label: "Assignments", path: "/lms/assignments" },
      { label: "Results", path: "/lms/results" },
      { label: "Certificates", path: "/lms/certificates" },
      { label: "Batches", path: "/lms/batches", requiredPermissions: ["lms.course.manage", "lms.assessment.grade"] },
      { label: "Students", path: "/lms/students", requiredPermissions: ["lms.course.manage", "lms.assessment.grade"] },
      { label: "Trainers", path: "/lms/trainers", requiredPermissions: ["lms.course.manage"] },
      { label: "Reports", path: "/lms/reports", requiredPermissions: ["lms.reports.read"] },
    ],
  },
  {
    key: "recruitment",
    name: "Recruitment & ATS",
    shortName: "Recruitment",
    category: "Revenue & Hiring",
    description: "Job requisitions, candidate pipelines, structured interview scorecards, restricted interviewer notes, and offer management.",
    basePath: "/recruitment",
    monthlyPriceUsd: 39,
    includedFeatures: ["Requisition publishing workflow", "Candidate pipeline & resumes", "Structured interview scorecards", "Restricted offer & feedback access"],
    personas: ["Recruiter", "Hiring Manager"],
    readPermissions: ["recruitment.job.read"],
    navItems: [
      { label: "Overview", path: "/recruitment" },
      { label: "Jobs", path: "/recruitment/jobs" },
      { label: "Candidates", path: "/recruitment/candidates" },
      { label: "Interviews", path: "/recruitment/interviews" },
      { label: "Offers", path: "/recruitment/offers" },
      { label: "Reports", path: "/recruitment/reports" },
    ],
  },
  {
    key: "equipment",
    name: "Equipment & Assets",
    shortName: "Equipment",
    category: "Operations & Finance",
    description: "Hardware asset registry, employee handovers, return inspections, warranty alerts, and maintenance scheduling.",
    basePath: "/equipment",
    monthlyPriceUsd: 29,
    includedFeatures: ["Asset tagging & serial registry", "Handover & return verification", "Warranty expiry monitoring", "Maintenance cost tracking"],
    personas: ["Asset Admin", "Asset Manager", "Employee"],
    readPermissions: ["equipment.asset.read"],
    navItems: [
      { label: "Overview", path: "/equipment" },
      { label: "Assets", path: "/equipment/assets" },
      { label: "Assignments", path: "/equipment/assignments" },
      { label: "Returns", path: "/equipment/returns" },
      { label: "Maintenance", path: "/equipment/maintenance" },
      { label: "Categories", path: "/equipment/categories" },
      { label: "Reports", path: "/equipment/reports" },
    ],
  },
  {
    key: "reception",
    name: "Reception & Visitors",
    shortName: "Reception",
    category: "Operations & Finance",
    description: "Front-desk visitor check-in/out, digital badges, host notifications, appointment calendar, and privacy-safe visitor logs.",
    basePath: "/reception",
    monthlyPriceUsd: 29,
    includedFeatures: ["Quick visitor check-in & badge printing", "Host arrival approval & alerts", "Timezone-aware appointment calendar", "PII masking & lobby privacy controls"],
    personas: ["Reception Admin", "Receptionist", "Front Desk Manager", "Host"],
    readPermissions: ["reception.visitor.read"],
    navItems: [
      { label: "Overview", path: "/reception" },
      { label: "Check-In", path: "/reception/check-in", requiredPermissions: ["reception.visitor.check_in"] },
      { label: "Visitors", path: "/reception/visitors" },
      { label: "Front-Desk Queue", path: "/reception/queue" },
      { label: "Appointments", path: "/reception/appointments" },
      { label: "Hosts", path: "/reception/hosts" },
      { label: "Reports", path: "/reception/reports" },
      { label: "Settings", path: "/reception/settings", requiredPermissions: ["reception.settings.manage"] },
    ],
  },
  {
    key: "staff_tasks",
    name: "Staff Tasks",
    shortName: "Staff Tasks",
    category: "Operations & Finance",
    description: "Company-wide operational task assignment, Kanban board, checklists, review approvals, and team workload visibility.",
    basePath: "/staff-tasks",
    monthlyPriceUsd: 35,
    includedFeatures: ["Manager, Staff & Admin dashboards", "Board, list & calendar views", "Checklists & manager approval flow", "Team workload balancing"],
    personas: ["Task Admin", "Team Manager", "Staff Member"],
    readPermissions: ["staff_tasks.task.read"],
    navItems: [
      { label: "Overview", path: "/staff-tasks" },
      { label: "Board", path: "/staff-tasks/board" },
      { label: "List", path: "/staff-tasks/list" },
      { label: "Calendar", path: "/staff-tasks/calendar" },
      { label: "My Tasks", path: "/staff-tasks/my-tasks" },
      { label: "Assigned by Me", path: "/staff-tasks/assigned-by-me", requiredPermissions: ["staff_tasks.task.assign"] },
      { label: "Projects", path: "/staff-tasks/projects" },
      { label: "Teams", path: "/staff-tasks/teams", requiredPermissions: ["staff_tasks.task.assign"] },
      { label: "Reports", path: "/staff-tasks/reports" },
      { label: "Settings", path: "/staff-tasks/settings", requiredPermissions: ["staff_tasks.settings.manage"] },
    ],
  },
  {
    key: "finance",
    name: "Finance & Accounting",
    shortName: "Finance",
    category: "Operations & Finance",
    description: "Invoices, expense approvals, vendor ledgers, departmental budgets, and server-verified transaction logs.",
    basePath: "/finance",
    monthlyPriceUsd: 69,
    includedFeatures: ["Invoices & payment tracking", "Receipt-backed expense approvals", "Vendor spend & payment terms", "Actual vs budget threshold controls"],
    personas: ["Finance Admin", "Accountant", "Finance Manager"],
    readPermissions: ["finance.read", "finance.expense.submit"],
    navItems: [
      { label: "Overview", path: "/finance", requiredPermissions: ["finance.read"] },
      { label: "Accounts", path: "/finance/accounts", requiredPermissions: ["finance.read"] },
      { label: "Invoices", path: "/finance/invoices", requiredPermissions: ["finance.read"] },
      { label: "Expenses", path: "/finance/expenses" },
      { label: "Vendors", path: "/finance/vendors", requiredPermissions: ["finance.read"] },
      { label: "Budgets", path: "/finance/budgets", requiredPermissions: ["finance.read"] },
      { label: "Transactions", path: "/finance/transactions", requiredPermissions: ["finance.read"] },
      { label: "Reports", path: "/finance/reports", requiredPermissions: ["finance.read"] },
    ],
  },
];

export function getModuleDefinition(moduleKey: ModuleKey): ModuleCatalogDefinition {
  const found = MODULE_CATALOG.find((m) => m.key === moduleKey);
  if (!found) {
    throw new Error(`Unknown module key: ${moduleKey}`);
  }
  return found;
}

export function getEntitlement(
  entitlements: ModuleEntitlement[],
  moduleKey: ModuleKey
): ModuleEntitlement | undefined {
  return entitlements.find((e) => e.module === moduleKey);
}

export function isEntitlementUsable(status: EntitlementStatus | undefined): boolean {
  return status === "active" || status === "trialing" || status === "past_due";
}

export function getAccessibleModules(
  entitlements: ModuleEntitlement[],
  membership: CurrentMembership
): ModuleCatalogDefinition[] {
  return MODULE_CATALOG.filter((mod) => {
    const ent = getEntitlement(entitlements, mod.key);
    if (!ent || !isEntitlementUsable(ent.status)) return false;
    return hasAnyPermission(membership, mod.readPermissions);
  });
}
