# 14 — Quality, Security and Release Checklist

## Multi-tenancy

- [ ] Organization context is required for all tenant workspace routes.
- [ ] User membership is verified by the server.
- [ ] Tenant-scoped query keys include organization identity.
- [ ] Switching organizations clears previous tenant caches.
- [ ] Direct URL access cannot reveal another tenant's records.
- [ ] Empty, deleted and suspended tenant states are handled.

## Subscription and module access

- [ ] Navigation reflects active module entitlements.
- [ ] Expired, suspended and trialing states are clear.
- [ ] Direct URL to an unentitled module shows a dedicated state.
- [ ] Subscription changes display server-calculated price impact.
- [ ] Seat/storage/student limits are visible where relevant.
- [ ] UI visibility is never treated as backend authorization.

## Roles and permissions

- [ ] Roles are organization-scoped.
- [ ] Permissions are checked for each action.
- [ ] Users with multiple roles receive the intended combined permissions.
- [ ] Department/resource scope is reflected in filters and views.
- [ ] Sensitive fields are masked without permission.
- [ ] Export, delete, approve and financial actions are protected.

## Authentication

- [ ] Sign-in errors are understandable without exposing account existence.
- [ ] Session expiry is handled.
- [ ] Invitation expiry/revocation states work.
- [ ] Sign-out clears tenant-scoped state.
- [ ] No access tokens or secrets are stored in localStorage.

## UI and accessibility

- [ ] All pages have loading, empty, error and success states.
- [ ] Forms show field-level validation.
- [ ] Destructive actions require confirmation.
- [ ] Keyboard navigation works.
- [ ] Focus indicators are visible.
- [ ] Mobile layouts are usable.
- [ ] Tables support narrow screens.
- [ ] Color is not the only status indicator.
- [ ] Reduced-motion preference is respected.

## Demo data and production readiness

- [ ] All demo records are fictional and labeled.
- [ ] Demo fixtures are isolated from production builds.
- [ ] No component silently substitutes fixtures when API fails.
- [ ] Production has no demo login or hardcoded admin account.
- [ ] Error monitoring and analytics are configured with privacy review.
- [ ] API contracts and generated types are versioned.

## Module acceptance

- [ ] HR list, detail, create/edit and approvals.
- [ ] Payroll review and approval flow with server-calculated totals.
- [ ] CRM lead pipeline and assignment.
- [ ] LMS Admin, Trainer and Student experiences.
- [ ] Recruitment candidate and interview workflow.
- [ ] Equipment assignment and return workflow.
- [ ] Finance invoice and expense workflow.
- [ ] Reception visitor check-in/check-out and appointment workflow.
- [ ] Staff Tasks assignment, board/list views and review workflow.
- [ ] Role-based dashboard differences verified for each persona.
