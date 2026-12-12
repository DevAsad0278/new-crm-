# Backend Plan — NestJS + PostgreSQL (Veridian Modular SaaS)

## 1. What the project is
A **frontend-only** Next.js 15 (App Router, React 19, TS, Tailwind 4, TanStack Query/Table, RHF+Zod, Zustand, Recharts, Vitest) multi-tenant "Business OS". Orgs subscribe to modules; users get access through roles/permissions.

- **Modules (11 feature folders):** Platform super-admin, Workspace (people/roles/invitations/billing/audit/notifications), HR, Payroll, CRM, Recruitment, LMS, Equipment, Finance, Reception, Staff Tasks.
- **Existing "plan":** `modular_saas_frontend_breakdown/` (17 spec docs; 01 scope, 05 entitlements, 12 API contracts, 14 security checklist, per-module 06–11, 15, 16).
- **Fake backend today:** `src/app/api/v1/[...path]/route.ts` (~1400 lines) + `src/mocks/store.ts` + `src/mocks/fixtures/*`. It *is* the de-facto API contract. The real backend must replace it.
- **Frontend contracts:** `src/types/*.ts` (entities), `src/lib/api/client.ts` (error shape `{code,message,fieldErrors,correlationId}`, cookie auth `credentials: include`, session cookie `mw_session`), `src/lib/permissions` (permission catalog, `*` and `module.*` wildcards), `src/lib/entitlements` (module catalog/status rules).
- Env: `NEXT_PUBLIC_API_BASE_URL` (empty = same origin), `NEXT_PUBLIC_DEMO_MODE`.

## 2. Principles from the spec the backend must enforce
1. Tenant isolation on every query (`organization_id`), membership verified server-side.
2. Module entitlement check (active/trialing usable; past_due/suspended/expired/cancelled blocked) per request.
3. RBAC with permission strings like `hr.employee.read`, `staff_tasks.task.approve`; wildcards `*`, `hr.*`.
4. Field masking (salary, phone, email) based on permission.
5. Audit log for sensitive actions; correlation IDs in errors.
6. No demo data in production.

## 3. Architecture
- NestJS monolith (modular), **Prisma or TypeORM** (recommend Prisma + SQL migrations), PostgreSQL 16.
- Global prefix `/api/v1`; `class-validator` DTOs (or Zod to reuse FE schemas); Swagger/OpenAPI → generate FE types.
- Auth: argon2 password hashing, JWT access + refresh in **httpOnly cookie** (`mw_session`) with CORS `credentials`. Email verify, forgot/reset, invitation tokens.
- Guards chain: `AuthGuard → TenantGuard (resolve org by id/slug, check membership) → EntitlementGuard (@RequireModule('hr')) → PermissionGuard (@RequirePermission('hr.employee.read'))`.
- Common: exception filter producing `{code,message,fieldErrors,correlationId}` (codes: UNAUTHENTICATED, ACCESS_DENIED, NOT_FOUND, VALIDATION, MODULE_UNAVAILABLE, SERVER_ERROR… check `types/core.ts` `ApiErrorCode`), pagination `{items,total,page}`, audit interceptor, rate limiting, Helmet, pino logging.
- Optional Postgres Row-Level Security via `SET app.current_org` as defence in depth.
- Infra: Docker Compose (postgres, redis for queues), BullMQ for emails/payroll runs/notifications, S3-compatible storage for documents/attachments.

### Nest module layout
```
src/
  common/ (guards, decorators, filters, interceptors, pagination)
  auth/ users/ organizations/ memberships/ roles-permissions/ invitations/
  subscriptions/ (plans, entitlements, invoices) platform/ (super-admin) audit/ notifications/
  hr/ payroll/ crm/ recruitment/ lms/ equipment/ finance/ reception/ staff-tasks/
```

## 4. Data model (core, then per module)
**Core:** `users`, `organizations(slug, status, industry, settings)`, `memberships(user,org,status,department)`, `roles(org, is_system)`, `role_permissions`, `membership_roles`, `invitations(token_hash, status, expires)`, `plans`, `plan_modules`, `subscriptions`, `module_entitlements(org,module,status,expires)`, `invoices`, `notifications`, `audit_events`, `sessions/refresh_tokens`, `email_verifications`, `password_resets`.
**HR:** departments, designations, employees, attendance, leave_balances, leave_requests, shifts, performance_reviews, hr_documents.
**Payroll:** salary_structures, payroll_runs, payslips, deduction_rules.
**CRM:** leads (pipeline stage), contacts, companies, activities, tasks, automations.
**Recruitment:** job_openings, candidates, interviews, offers.
**LMS:** courses, lessons, batches, enrollments, assessments, submissions, certificates, announcements.
**Equipment:** asset_categories, assets, assignments, returns, maintenance.
**Finance:** accounts, invoices, expenses (approval flow), vendors, budgets, transactions.
**Reception:** visitors (check-in/out), appointments, hosts, queue, settings.
**Staff Tasks:** tasks, subtasks/checklist, comments, attachments, teams, projects, activity timeline, categories/workflow settings.
All tenant tables: `id uuid`, `organization_id` (indexed, part of composite FKs/uniques), `created_at/updated_at`, soft delete where needed. Money as `numeric(14,2)` + currency.

## 5. API surface (derive from mock route.ts; match paths exactly so FE just flips off mocks)
- **Auth:** `POST /auth/sign-in | sign-out | forgot-password | reset-password | accept-invite`, `GET /auth/invitations/:token`, `POST /onboarding`, `GET/PATCH /me`.
- **Platform (platform admin only):** `/platform/overview, organizations(+/:id, PATCH /:id/status), subscriptions, plans, users, audit-logs`.
- **Org (`/organizations/:org/…`):** `context, overview, settings, people(+PATCH), roles(POST/PATCH), invitations(GET/POST/PATCH), subscription(+/preview), notifications, audit`.
- **Modules:** `hr/*, payroll/*, crm/*, recruitment/*, lms/*, equipment/*, finance/*, reception/*, staff-tasks/*` (collections, detail, create/update, status-transition actions such as visitors check-in/check-out, expense approve, task submit/approve, payroll run process).
Note: `/auth/demo-accounts` and `x-demo-state` header are mock-only; drop them.

## 6. Delivery phases
| Phase | Scope | Exit criteria |
|---|---|---|
| 0 | Repo scaffold (`/backend` Nest), Docker Compose, config, migrations, CI, lint, OpenAPI | `GET /health`, DB migrates |
| 1 | Auth, sessions, users, email verify/reset, `/me` | FE sign-in/forgot/reset pages work |
| 2 | Orgs, memberships, roles/permissions catalog, invitations, onboarding, tenant+permission guards, audit | Workspace/people/roles pages work; isolation tests |
| 3 | Plans, subscriptions, entitlements guard, billing invoices, platform admin APIs | Platform + billing pages work |
| 4 | Staff Tasks, Reception (simplest, shows pattern) + notifications | |
| 5 | HR → Payroll (depends on employees) | |
| 6 | CRM → Recruitment | |
| 7 | LMS, Equipment, Finance | |
| 8 | Hardening: RLS, rate limits, exports, file uploads, reports/aggregates, e2e (Playwright vs real API), seed script, deploy | Checklist in doc 14 green |

## 7. Testing & quality
Unit (services), e2e with Testcontainers Postgres (cross-tenant access must 403/404, entitlement-blocked, permission-denied per endpoint), contract check against `src/types`, seed script replacing `mocks/fixtures`.

## 8. Decisions (confirmed)
1. **ORM:** Prisma + PostgreSQL.
2. **Billing:** no payment gateway. Platform super-admin manually manages plans, subscriptions, module entitlements, expiry dates and marks invoices paid/unpaid. Invoices are records only; no Stripe, webhooks or card data.
3. **Location:** `/backend` folder in this repo (monorepo).
4. **Org identifier:** accept both slug and id in `:organization` path param (slug resolved to id in `TenantGuard`).
5. Module key naming: use `staff_tasks` in DB/permissions/entitlements, `staff-tasks` only in URL paths.

## 9. Remaining open items (decide later)
Email provider, file storage (local disk vs S3), report/export scope, real-time needs. Port business logic from the mock `route.ts` deliberately.
