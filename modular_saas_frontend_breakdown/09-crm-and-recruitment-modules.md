# 09 — CRM and Recruitment Frontend

## CRM dashboard

Widgets:
- New leads.
- Leads by stage.
- Open opportunities.
- Follow-ups due.
- Conversion rate.
- Sales activity.
- Pipeline value returned by API.

## Lead management

Lead list:
- Lead name.
- Company.
- Email/phone (permission-controlled).
- Source.
- Owner.
- Pipeline stage.
- Priority.
- Last activity.
- Next follow-up.

Lead detail:
- Contact and company details.
- Pipeline stage history.
- Notes and activities.
- Tasks and follow-ups.
- Communication timeline.
- Related opportunities.
- Attachments.
- Audit history.

Actions: create, edit, assign, qualify, convert, archive and export, according to permissions.

## Pipeline

- Kanban and table views.
- Drag-and-drop stage change only if permitted.
- Optimistic updates must roll back on API failure.
- Stage changes must be recorded by the backend.
- Provide keyboard-accessible alternative to drag-and-drop.

## CRM tasks and activities

- Task owner, due date, priority and status.
- Follow-up reminders.
- Activity timeline.
- Filters for overdue, due today, upcoming and completed.
- Automation configuration is a separate permissioned screen.

## Recruitment dashboard

Widgets:
- Open jobs.
- New applications.
- Candidates by stage.
- Interviews upcoming.
- Offers awaiting response.

## Jobs

- Job list and detail.
- Draft, published, paused and closed states.
- Department, location, employment type and hiring manager.
- Application pipeline.

## Candidate profile

Tabs:
- Overview.
- Resume/documents.
- Application history.
- Interview feedback (restricted).
- Notes and activity.
- Offer details (restricted).

## Interview workflow

- Schedule and reschedule.
- Interview panel.
- Structured scorecard.
- Feedback submission.
- Decision status.
- Calendar integration only when configured.

Do not expose confidential interviewer notes to candidates or users without permission.
