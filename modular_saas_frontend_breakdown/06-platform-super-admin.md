# 06 — Platform Super Admin Console

Only platform-authorized staff may access `/platform`. Tenant Company Owners must never be treated as Super Admins.

## Overview dashboard

Widgets:
- Total organizations.
- Active, trialing, suspended and cancelled subscriptions.
- Monthly recurring revenue (MRR) and annual recurring revenue (ARR), using server-calculated values.
- Active users and module adoption.
- Recent signups.
- Failed payments requiring review.
- Platform incidents or service notices, if integrated.

## Organizations directory

Columns:
- Organization name and slug.
- Industry and country.
- Owner/contact.
- Subscription status.
- Active modules.
- Created date.
- Last activity.
- Actions: view, suspend/reactivate (permission gated), support view.

Filters: status, industry, country, module, created date and search.

## Organization detail

Tabs:
- Overview.
- Subscription and invoices.
- Enabled modules and usage.
- Members (limited platform support view).
- Audit events.
- Support notes (if supported).

Platform support access to tenant data must be explicitly permissioned, time-bound where possible and audited. Do not silently impersonate a tenant user.

## Plans and module catalogue

- Create/edit plan metadata.
- Configure included module entitlements and limits.
- Set plan visibility and availability.
- Configure module catalogue descriptions and feature flags.
- Show historical usage of a plan before changing it.
- Do not edit an active subscription's historical invoice data.

## Platform audit log

Filters: actor, organization, event type, date range and outcome.
Each row opens event detail with timestamp, actor, tenant, action, target and correlation/reference ID.
Sensitive values and secrets must never be displayed.
