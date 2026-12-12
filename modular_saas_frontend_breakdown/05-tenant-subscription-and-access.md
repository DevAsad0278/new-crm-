# 05 — Tenant, Subscription and Access UX

## Tenant context

Every authenticated tenant request and page must be associated with an organization context. The frontend may carry an organization slug in the route, but the backend must verify that the authenticated user belongs to that tenant.

UI requirements:
- Organization switcher.
- Organization profile and branding settings.
- Current subscription status.
- Module entitlement list.
- User and role management.
- Usage and limits view.

## Module entitlement states

| State | UI behavior |
|---|---|
| Active | Module available if user permission also allows it |
| Trialing | Available with trial indicator and end date |
| Past due / grace period | Show billing warning and permitted grace behavior |
| Suspended | Show module unavailable with billing/support explanation |
| Expired / cancelled | Show upgrade/reactivation route |
| Not subscribed | Show module catalogue or request-access state |

The backend is authoritative for entitlements. Do not infer entitlement from a plan label.

## Module catalogue

Each module card should show:
- Module name and purpose.
- Included feature summary.
- Price or “contact sales” as returned by API.
- Billing interval.
- Current entitlement state.
- Included usage limits.
- Upgrade/downgrade action if the user is authorized.

## Subscription change flow

1. Select modules or plan.
2. Show current selection and proposed selection.
3. Display prorated amount or next invoice impact returned by backend.
4. Show effective date and any feature/limit changes.
5. Require explicit confirmation.
6. Submit change request.
7. Display server-confirmed result and updated entitlements.

Do not calculate authoritative taxes, prorations or invoice totals in the frontend.

## User and role management

- Invite user by email.
- Select one or more roles from roles available to the tenant.
- Assign department/team scope where supported.
- Show invitation state: pending, accepted, expired, revoked.
- Edit role assignments with confirmation.
- Deactivate membership without deleting the user's global identity.
- Role editor groups permissions by module and action.
- Include “select all in section” but clearly show inherited and explicit permissions.

## Permission model in the UI

Permission examples:
- `hr.employee.read`
- `hr.employee.create`
- `hr.employee.update`
- `hr.employee.delete`
- `payroll.run.approve`
- `crm.lead.assign`
- `lms.course.publish`
- `reception.visitor.check_in`
- `reception.visitor.check_out`
- `reception.appointment.manage`
- `staff_tasks.task.create`
- `staff_tasks.task.assign`
- `staff_tasks.task.approve`
- `finance.invoice.export`

Use a centralized permission helper. A UI guard is only a usability feature; every API endpoint must independently enforce the permission.
