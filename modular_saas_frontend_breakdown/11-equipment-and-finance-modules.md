# 11 — Equipment and Finance Frontend

## Equipment dashboard

Widgets:
- Total assets.
- Assigned assets.
- Available assets.
- Assets under maintenance.
- Warranty expiring.
- Overdue returns.

## Asset directory

Fields:
- Asset tag / unique code.
- Name and category.
- Serial number.
- Location.
- Purchase date and value (permission-controlled).
- Warranty end date.
- Status.
- Current assignee.

Asset detail tabs:
- Overview.
- Assignment history.
- Maintenance.
- Warranty.
- Documents.
- Activity log.

Workflows:
- Register asset.
- Assign asset to employee.
- Confirm handover.
- Request return.
- Confirm returned condition.
- Schedule maintenance.
- Mark disposed/retired with reason.

## Finance dashboard

Widgets:
- Income.
- Expenses.
- Outstanding invoices.
- Cash/bank balances where integrated.
- Budget utilization.
- Recent transactions.
- Receivables/payables summaries.

## Invoices

- Invoice list and detail.
- Draft, issued, partially paid, paid, overdue, void states.
- Customer/vendor details.
- Line items and taxes returned by API.
- Download/print invoice only when authorized.
- Payment history.

## Expenses

- Expense submission.
- Category and cost center.
- Receipt attachment.
- Approval workflow.
- Reimbursement status.
- Filters and reports.

## Vendors and budgets

- Vendor directory and detail.
- Vendor invoices and payment history.
- Budget periods and categories.
- Actual vs budget display.
- Approval thresholds from backend configuration.

## Finance safeguards

- Do not calculate or post authoritative ledger entries in the frontend.
- Display server-provided totals and balances.
- Require confirmation for irreversible actions.
- Restrict exports and sensitive account data by permission.
- Maintain clear draft, pending approval, posted and reversed states.
