# 08 — HR and Payroll Frontend

## HR dashboard

Role-aware widgets:
- Headcount.
- New joiners.
- Attendance summary.
- Pending leave approvals.
- Upcoming birthdays/work anniversaries only if enabled by tenant policy.
- Department distribution.
- Recent employee changes.

## Employee directory

List columns:
- Employee ID.
- Name and avatar.
- Department.
- Designation.
- Employment status.
- Joining date.
- Manager.

Filters: department, location, status, employment type and joining date.
Actions: add employee, view profile, edit, export—each permission gated.

## Employee profile

Tabs:
- Overview.
- Employment.
- Personal/contact information (privacy-controlled).
- Attendance.
- Leave.
- Documents.
- Equipment assigned.
- Payroll summary (only if Payroll entitlement and permission exist).
- Activity history.

Sensitive personal fields should be masked unless the current user has permission.

## Attendance

- Daily/weekly/monthly views.
- Clock-in/out records if integrated.
- Manual correction request.
- Exceptions and missing punches.
- Filters by department, employee and date.
- Show timezone explicitly.

## Leave management

- Leave types and balances.
- Request form.
- Approval queue.
- Calendar view.
- Request timeline and decision notes.
- Employee sees only their own records unless granted manager access.

## Payroll dashboard

- Payroll period selector.
- Draft, review, approved, processing and paid states.
- Gross pay, deductions and net pay summary from API.
- Exceptions requiring attention.
- Payroll history.

## Payroll run flow

1. Select payroll period.
2. Preview employees included.
3. Review missing data and exceptions.
4. Review server-calculated totals.
5. Submit for approval.
6. Authorized approver confirms.
7. Show processing status returned by backend.
8. Display payslips when released.

Frontend must not calculate or finalize legal payroll, taxes, deductions or net pay. It displays backend-calculated results and captures authorized inputs.

## Employee self-service

- Profile.
- Attendance history.
- Leave requests and balances.
- Payslips (only when released).
- Assigned equipment.
- Requests and notifications.
