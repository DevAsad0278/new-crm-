# 02 — Information Architecture and Routes

Use Next.js App Router. Route groups are organizational and do not appear in URLs.

## Public routes

| Route | Page |
|---|---|
| `/` | Marketing landing page |
| `/pricing` | Plans and module pricing |
| `/modules` | Module directory |
| `/contact` | Contact sales |
| `/auth/sign-in` | Sign in |
| `/auth/forgot-password` | Password reset request |
| `/auth/reset-password` | Reset password |
| `/auth/accept-invite/[token]` | Accept invitation |
| `/auth/verify-email` | Email verification state |

## Authenticated platform routes

| Route | Access |
|---|---|
| `/platform` | SaaS Super Admin overview |
| `/platform/organizations` | Organization directory |
| `/platform/organizations/[organizationId]` | Tenant overview and status |
| `/platform/subscriptions` | Platform subscription oversight |
| `/platform/plans` | Plan catalogue and entitlements |
| `/platform/modules` | Global module catalogue |
| `/platform/users` | Platform user directory |
| `/platform/audit-logs` | Platform audit events |
| `/platform/settings` | Platform configuration |

## Tenant routes

Use `/app/[organizationSlug]` as the tenant workspace root. Resolve the tenant from the authenticated session and verify membership server-side.

| Route | Page |
|---|---|
| `/app/[organizationSlug]` | Organization overview |
| `/app/[organizationSlug]/workspace` | Workspace home |
| `/app/[organizationSlug]/modules` | Subscribed modules |
| `/app/[organizationSlug]/people` | User directory |
| `/app/[organizationSlug]/roles` | Roles and permissions |
| `/app/[organizationSlug]/invitations` | Invitations |
| `/app/[organizationSlug]/subscription` | Subscription and usage |
| `/app/[organizationSlug]/billing` | Invoices and payment history |
| `/app/[organizationSlug]/settings` | Organization settings |
| `/app/[organizationSlug]/notifications` | Notifications |
| `/app/[organizationSlug]/profile` | Current user's profile |

## Module route groups

### HR
- `/hr`
- `/hr/employees`
- `/hr/employees/[employeeId]`
- `/hr/departments`
- `/hr/designations`
- `/hr/attendance`
- `/hr/leaves`
- `/hr/shifts`
- `/hr/performance`
- `/hr/documents`
- `/hr/reports`

### Payroll
- `/payroll`
- `/payroll/salary-structures`
- `/payroll/runs`
- `/payroll/runs/[runId]`
- `/payroll/payslips`
- `/payroll/deductions`
- `/payroll/reports`

### CRM
- `/crm`
- `/crm/leads`
- `/crm/leads/[leadId]`
- `/crm/contacts`
- `/crm/companies`
- `/crm/pipeline`
- `/crm/tasks`
- `/crm/activities`
- `/crm/reports`
- `/crm/automation`

### LMS
- `/lms`
- `/lms/courses`
- `/lms/courses/[courseId]`
- `/lms/lessons/[lessonId]`
- `/lms/my-learning`
- `/lms/assessments`
- `/lms/assignments`
- `/lms/results`
- `/lms/certificates`
- `/lms/batches`
- `/lms/students`
- `/lms/trainers`
- `/lms/reports`

### Recruitment
- `/recruitment`
- `/recruitment/jobs`
- `/recruitment/jobs/[jobId]`
- `/recruitment/candidates`
- `/recruitment/candidates/[candidateId]`
- `/recruitment/interviews`
- `/recruitment/offers`
- `/recruitment/reports`

### Equipment
- `/equipment`
- `/equipment/assets`
- `/equipment/assets/[assetId]`
- `/equipment/assignments`
- `/equipment/returns`
- `/equipment/maintenance`
- `/equipment/categories`
- `/equipment/reports`

### Reception
- `/reception`
- `/reception/overview`
- `/reception/visitors`
- `/reception/visitors/[visitorId]`
- `/reception/check-in`
- `/reception/appointments`
- `/reception/queue`
- `/reception/hosts`
- `/reception/reports`
- `/reception/settings`

### Staff Tasks
- `/staff-tasks`
- `/staff-tasks/board`
- `/staff-tasks/list`
- `/staff-tasks/calendar`
- `/staff-tasks/my-tasks`
- `/staff-tasks/assigned-by-me`
- `/staff-tasks/tasks/[taskId]`
- `/staff-tasks/projects`
- `/staff-tasks/teams`
- `/staff-tasks/reports`
- `/staff-tasks/settings`

### Finance
- `/finance`
- `/finance/overview`
- `/finance/accounts`
- `/finance/invoices`
- `/finance/invoices/[invoiceId]`
- `/finance/expenses`
- `/finance/vendors`
- `/finance/budgets`
- `/finance/transactions`
- `/finance/reports`

## Navigation behavior

- Sidebar contents are generated from the current user's tenant membership, module entitlements and permissions.
- Do not hardcode all modules as available.
- Show unavailable modules in the module marketplace only if the user has permission to view or purchase modules.
- A direct URL to an unsubscribed module must render a dedicated `ModuleNotSubscribed` state, not a blank page.
- A direct URL to a forbidden page must render `AccessDenied`; do not redirect silently to a different module.
- Unknown or deleted tenant slug must show a safe not-found state.
- Preserve selected organization in navigation and page refresh.
