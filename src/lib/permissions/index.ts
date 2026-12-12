import type { CurrentMembership } from "@/types/core";

export function hasPermission(
  membership: Pick<CurrentMembership, "permissions"> | null | undefined,
  permission: string
): boolean {
  if (!membership) return false;
  if (membership.permissions.includes("*")) return true;
  if (membership.permissions.includes(permission)) return true;

  // Support module-level wildcards such as "hr.*"
  const [modulePrefix] = permission.split(".");
  if (modulePrefix && membership.permissions.includes(`${modulePrefix}.*`)) {
    return true;
  }
  return false;
}

export function hasAnyPermission(
  membership: Pick<CurrentMembership, "permissions"> | null | undefined,
  permissions: string[]
): boolean {
  if (permissions.length === 0) return true;
  return permissions.some((p) => hasPermission(membership, p));
}

export function hasAllPermissions(
  membership: Pick<CurrentMembership, "permissions"> | null | undefined,
  permissions: string[]
): boolean {
  if (permissions.length === 0) return true;
  return permissions.every((p) => hasPermission(membership, p));
}

export function hasRole(
  membership: Pick<CurrentMembership, "roles"> | null | undefined,
  role: string
): boolean {
  if (!membership) return false;
  return membership.roles.some((r) => r.toLowerCase() === role.toLowerCase());
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "••••@••••";
  const prefix = local.slice(0, 2);
  return `${prefix}•••@${domain}`;
}

export function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return "••••";
  return `••• ••• ${trimmed.slice(-4)}`;
}

export function maskCurrency(): string {
  return "••••••";
}

export interface PermissionCatalogGroup {
  module: string;
  label: string;
  permissions: { key: string; label: string; description: string }[];
}

export const PERMISSION_CATALOG: PermissionCatalogGroup[] = [
  {
    module: "workspace",
    label: "Workspace & Access",
    permissions: [
      { key: "workspace.settings.manage", label: "Manage workspace settings", description: "Edit organization profile, localization, and security." },
      { key: "workspace.people.read", label: "View team directory", description: "Inspect member roster and departments." },
      { key: "workspace.people.manage", label: "Manage members & invitations", description: "Invite, assign roles, and deactivate members." },
      { key: "workspace.roles.manage", label: "Manage roles & permissions", description: "Create and update organization-scoped roles." },
      { key: "workspace.subscription.manage", label: "Manage subscription & billing", description: "Change modules, plans, and view invoices." },
      { key: "workspace.audit.read", label: "View audit logs", description: "Inspect tenant security and operational audit trail." },
    ],
  },
  {
    module: "hr",
    label: "HR",
    permissions: [
      { key: "hr.employee.read", label: "View employees", description: "Browse employee directory and profiles." },
      { key: "hr.employee.create", label: "Create employees", description: "Add new employee records." },
      { key: "hr.employee.update", label: "Update employees", description: "Edit employment and department assignments." },
      { key: "hr.employee.pii", label: "View sensitive personal data", description: "Unmask personal email, national ID, and emergency contact." },
      { key: "hr.leave.approve", label: "Approve leave requests", description: "Review and approve or reject team leave requests." },
      { key: "hr.employee.export", label: "Export HR records", description: "Download CSV/JSON employee and attendance reports." },
    ],
  },
  {
    module: "payroll",
    label: "Payroll",
    permissions: [
      { key: "payroll.read", label: "View payroll runs", description: "View payroll periods and summaries." },
      { key: "payroll.run.create", label: "Prepare payroll runs", description: "Submit payroll runs for approval." },
      { key: "payroll.run.approve", label: "Approve & release payroll", description: "Authorize payroll totals and release payslips." },
      { key: "payroll.payslip.self", label: "View own payslips", description: "Access personal released payslips." },
    ],
  },
  {
    module: "crm",
    label: "CRM",
    permissions: [
      { key: "crm.lead.read", label: "View leads & pipeline", description: "Browse leads, contacts, and companies." },
      { key: "crm.lead.create", label: "Create leads", description: "Add new leads and opportunities." },
      { key: "crm.lead.assign", label: "Assign & move stages", description: "Reassign owners and update pipeline stages." },
      { key: "crm.contact.pii", label: "View direct contact details", description: "Unmask lead email and phone numbers." },
      { key: "crm.automation.manage", label: "Manage CRM automation", description: "Configure lead routing and follow-up rules." },
    ],
  },
  {
    module: "lms",
    label: "LMS",
    permissions: [
      { key: "lms.course.read", label: "View courses & learning", description: "Browse enrolled or assigned courses." },
      { key: "lms.course.manage", label: "Manage courses & batches", description: "Create courses, assign trainers, and manage enrollments." },
      { key: "lms.course.publish", label: "Publish courses", description: "Approve and publish courses to learners." },
      { key: "lms.assessment.grade", label: "Grade & review submissions", description: "Evaluate quizzes, assignments, and presentations." },
      { key: "lms.reports.read", label: "View LMS analytics", description: "Monitor cohort completion and assessment metrics." },
    ],
  },
  {
    module: "recruitment",
    label: "Recruitment",
    permissions: [
      { key: "recruitment.job.read", label: "View jobs & candidates", description: "View open requisitions and applicant pipeline." },
      { key: "recruitment.job.manage", label: "Manage jobs & offers", description: "Publish openings and extend offers." },
      { key: "recruitment.feedback.read", label: "View confidential feedback", description: "Read restricted interview scorecards and offer details." },
    ],
  },
  {
    module: "equipment",
    label: "Equipment",
    permissions: [
      { key: "equipment.asset.read", label: "View assets", description: "Inspect inventory and assigned hardware." },
      { key: "equipment.asset.manage", label: "Assign & maintain assets", description: "Register, assign, return, and schedule maintenance." },
      { key: "equipment.asset.financials", label: "View asset purchase value", description: "See asset acquisition cost and depreciation." },
    ],
  },
  {
    module: "reception",
    label: "Reception",
    permissions: [
      { key: "reception.visitor.read", label: "View visitor log", description: "View expected and on-site visitors." },
      { key: "reception.visitor.check_in", label: "Check in visitors", description: "Register arrival and issue visitor badges." },
      { key: "reception.visitor.check_out", label: "Check out visitors", description: "Record departure time." },
      { key: "reception.appointment.manage", label: "Manage appointments", description: "Schedule, reschedule, and cancel visits." },
      { key: "reception.visitor.pii", label: "View visitor contact details", description: "Unmask visitor email and phone numbers." },
      { key: "reception.settings.manage", label: "Configure reception", description: "Manage locations, consent policies, and badges." },
    ],
  },
  {
    module: "staff_tasks",
    label: "Staff Tasks",
    permissions: [
      { key: "staff_tasks.task.read", label: "View tasks", description: "View assigned or team-scoped tasks." },
      { key: "staff_tasks.task.create", label: "Create tasks", description: "Create operational tasks and checklists." },
      { key: "staff_tasks.task.update", label: "Update task progress", description: "Update status, progress, and checklists." },
      { key: "staff_tasks.task.assign", label: "Assign tasks", description: "Assign tasks across permitted staff and teams." },
      { key: "staff_tasks.task.submit_for_review", label: "Submit for review", description: "Send completed work to manager review." },
      { key: "staff_tasks.task.approve", label: "Approve task completion", description: "Approve or return tasks awaiting review." },
      { key: "staff_tasks.task.export", label: "Export task reports", description: "Export workload and completion reports." },
      { key: "staff_tasks.settings.manage", label: "Configure task workflows", description: "Manage categories and approval rules." },
    ],
  },
  {
    module: "finance",
    label: "Finance",
    permissions: [
      { key: "finance.read", label: "View finance overview", description: "View ledger summaries, budgets, and transactions." },
      { key: "finance.invoice.manage", label: "Manage invoices", description: "Create, issue, and track invoice payments." },
      { key: "finance.invoice.export", label: "Export & print invoices", description: "Download or print authorized invoice documents." },
      { key: "finance.expense.submit", label: "Submit expenses", description: "Submit expense claims with receipts." },
      { key: "finance.expense.approve", label: "Approve expenses", description: "Approve or reject expense claims." },
    ],
  },
];
