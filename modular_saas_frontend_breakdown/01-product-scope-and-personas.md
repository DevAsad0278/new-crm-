# 01 — Product Scope and Personas

## Product definition

A modular, multi-tenant SaaS platform for businesses and educational organizations. Each customer creates an organization workspace, selects subscribed modules, invites users and assigns roles. Users see only the workspaces, modules and actions they are entitled to use.

## Modules

| Module | Primary capabilities | Main personas |
|---|---|---|
| HR | Employees, departments, attendance, leave, shifts, performance, documents | HR Admin, HR Manager, Employee |
| Payroll | Salary structures, payroll runs, payslips, deductions, allowances, payroll reports | Payroll Admin, Payroll Manager, Employee |
| CRM | Leads, contacts, pipeline, activities, tasks, follow-ups, automation views | CRM Admin, Sales Manager, Sales Agent |
| LMS | Courses, lessons, recorded content, quizzes, assignments, exams, progress, certificates | LMS Admin, Trainer, Student |
| Recruitment | Job openings, applicants, hiring stages, interviews, offers | Recruiter, Hiring Manager |
| Equipment | Assets, assignment, return, maintenance, warranty, inventory | Asset Admin, Asset Manager, Employee |
| Reception | Visitor check-in/out, appointments, front-desk queue, host notifications, visitor logs and badges | Receptionist, Front Desk Manager, Security/Host (limited) |
| Staff Tasks | Task creation, assignment, priorities, due dates, checklists, comments, attachments, approvals and progress tracking | Task Admin, Team Manager, Staff Member |
| Finance | Invoices, expenses, vendors, budgets, transactions and reports | Finance Admin, Accountant, Finance Manager |

## Platform-level personas

### SaaS Super Admin
Operates the SaaS platform itself. Manages organizations, plans, subscriptions, platform-level configuration, support visibility and platform audit events. This role is not the same as a customer's Company Owner.

### Organization Owner
Owns one tenant workspace. Manages company profile, subscribed modules, billing contacts, team invitations and organization administrators.

### Organization Admin
Manages assigned workspace settings, users, roles and operational modules within granted permissions.

### Department Manager
Views and manages the data and workflows for assigned departments or teams.

### Module Specialist
Examples: HR Manager, Payroll Manager, CRM Manager, Trainer, Recruiter, Accountant or Asset Manager.

### Employee
Uses employee-facing features such as profile, leave requests, attendance, payslips and assigned equipment, according to permissions.

### Student
Uses the LMS learning experience: enrolled courses, recorded lessons, assessments, results and certificates.

## Important product rules

- A tenant may have zero or more subscribed modules, including Reception and Staff Tasks.
- A module entitlement can be active, trialing, scheduled to cancel, suspended or expired.
- A user can belong to more than one organization. Organization context must be explicit.
- A user can have different roles in different organizations.
- A role may contain multiple permissions; permissions are scoped to a module and optionally a resource or department.
- A tenant's subscription does not automatically grant every user access to that module.
- A user can be invited before accepting the invitation; invitation status is visible to admins.
- Subscription changes must show effective date, price impact and confirmation before applying.
- All dates and currency amounts must be formatted using tenant locale and currency settings.
