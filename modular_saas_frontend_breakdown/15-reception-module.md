# 15 — Reception Module

## Purpose

A tenant-scoped front-desk and visitor-management module for offices, campuses, clinics and other organizations. Reception is independently subscribable. It must not be confused with the platform's SaaS support desk.

## Roles

- Reception Admin: configures reception settings, locations, visitor policies and access.
- Receptionist: manages daily visitor check-in/out, appointments and front-desk queue.
- Front Desk Manager: monitors reception operations and reports.
- Host/Employee: receives visitor notifications and confirms meeting readiness; sees only relevant visitor details.
- Security (optional): verifies visitor status and authorized check-out where configured.

## Reception dashboard

Widgets:
- Visitors currently on site.
- Expected visitors today.
- Checked-in visitors.
- Pending approvals.
- Upcoming appointments.
- Average check-in time (server-calculated).
- Recent visitor activity.

## Visitor workflow

1. Search for an existing visitor or create a new visitor entry.
2. Capture visitor name, organization, contact details (only required fields), purpose, host and location.
3. Record consent/acknowledgement if the tenant's policy requires it.
4. Submit check-in.
5. Show a check-in confirmation and visitor pass/badge option if configured.
6. Notify the host through configured channels.
7. Host can acknowledge or decline the visit if approval is enabled.
8. Receptionist checks visitor out and records the time.
9. Keep a tenant-scoped visitor history according to retention policy.

## Screens

- Overview dashboard.
- Visitor directory and visitor detail.
- Quick check-in form.
- Current visitors/on-site list.
- Check-out action.
- Appointment calendar and appointment detail.
- Front-desk queue.
- Host directory/notification preferences.
- Visitor reports.
- Reception settings: locations, check-in fields, approval rules, badge template and retention settings.

## Visitor list columns

- Visitor name.
- Organization.
- Host.
- Visit purpose.
- Location.
- Expected/check-in time.
- Status: expected, awaiting approval, checked in, checked out, declined or no-show.

Filters: date, location, host, status and search.

## Appointment management

- Create appointment for a visitor.
- Select host, date/time, location and purpose.
- Send invitation/reminder only when notification integration is configured.
- Reschedule or cancel with an audit trail.
- Show calendar timezone explicitly.

## Privacy and safety

- Collect only the personal data the tenant needs.
- Mask phone/email from roles that do not need them.
- Do not expose visitor records across tenants.
- Show a clear notice before printing or exporting visitor data.
- Apply tenant-configured retention and deletion policy.
- Do not display sensitive visit purpose on public lobby screens.
- All check-in/out and approval actions must be authorized and audited.

## Demo data

Use the fictional visitor fixtures in `12-demo-data-and-api-contracts.md`. Show a persistent `DEMO` environment indicator. Do not use real visitor data in screenshots or tests.
