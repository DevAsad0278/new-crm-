# Modular SaaS Platform — Frontend Specification

**Product type:** Multi-tenant, modular Business Operating System  
**Frontend:** Next.js App Router + TypeScript  
**UI:** Tailwind CSS + shadcn/ui (Radix UI)  
**Data layer:** TanStack Query + typed API client  
**Forms:** React Hook Form + Zod  
**Tables:** TanStack Table  
**Charts:** Recharts  
**Icons:** Lucide React  
**Testing:** Vitest, React Testing Library, Playwright  
**Language:** TypeScript for application code; SQL belongs to the backend/database layer.

## Purpose

A single SaaS platform where an organization subscribes to one or more modules—HR, Payroll, CRM, LMS, Recruitment, Equipment and Finance—and grants users access according to role and permissions.

This package defines the **frontend scope and implementation contract**. It is a frontend-first specification, not a backend implementation. All sample records in this specification are clearly marked as demo/seed data. Production screens must use API data and must not silently fall back to fake records.

## Product principles

1. **One platform, isolated workspaces:** every organization has its own tenant context.
2. **Module entitlements:** a module is visible only when the tenant has an active entitlement.
3. **RBAC:** a user's role and granular permissions determine available actions.
4. **Role-aware dashboards:** the same module can show different views to an administrator, manager, employee, trainer or student.
5. **No trust in the browser:** hiding a button is not authorization. The API must enforce tenant, subscription and permission checks.
6. **Responsive by default:** desktop, tablet and mobile layouts are first-class.
7. **Accessible:** keyboard navigation, visible focus, semantic controls, contrast and screen-reader labels.
8. **Auditable UX:** destructive actions, approvals, exports and access changes require clear confirmation and feedback.

## Included files

- `01-product-scope-and-personas.md` — product boundaries and user personas.
- `02-information-architecture-and-routes.md` — route map and navigation.
- `03-design-system-and-ui-standards.md` — design tokens and reusable UI patterns.
- `04-authentication-and-onboarding.md` — sign-in, tenant creation and invitations.
- `05-tenant-subscription-and-access.md` — tenant switching, module entitlements and RBAC UX.
- `06-platform-super-admin.md` — SaaS owner console.
- `07-organization-workspace.md` — tenant workspace and shared settings.
- `08-hr-and-payroll-modules.md` — HR and Payroll frontend.
- `09-crm-and-recruitment-modules.md` — CRM and Recruitment frontend.
- `10-lms-module.md` — Student, Trainer and LMS Admin dashboards.
- `11-equipment-and-finance-modules.md` — asset and finance frontend.
- `12-demo-data-and-api-contracts.md` — realistic demo data, API contracts and state rules.
- `13-frontend-architecture-and-folder-structure.md` — project structure and engineering conventions.
- `14-quality-security-and-release-checklist.md` — QA, security UX and release acceptance.
- `15-reception-module.md` — front-desk, visitor and appointment management.
- `16-staff-tasks-module.md` — task assignment, team workload and approvals.

## Suggested implementation order

1. App shell, design system, authentication and organization context.
2. Super Admin console, tenant onboarding and subscription management.
3. Entitlement-aware navigation, role/permission management and audit UI.
4. Shared data table, filters, forms, detail pages and dashboard widgets.
5. HR + Payroll, CRM + Recruitment, LMS, Equipment + Finance, Reception and Staff Tasks.
6. Integration states, notifications, empty states, accessibility and end-to-end testing.

## Non-goals

- Do not implement real authentication, payments, payroll calculations, email delivery, video streaming or financial posting in the browser.
- Do not store secrets or authoritative permissions in local storage.
- Do not treat demo data as production records.
- Do not assume every tenant subscribes to every module.
