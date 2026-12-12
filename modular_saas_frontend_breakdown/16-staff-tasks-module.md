# 16 — Staff Tasks Module

## Purpose

A company-wide task assignment and execution module. It is independently subscribable and supports work allocation across teams, departments and individual staff members.

This module is for operational staff tasks and lightweight team coordination. It is not automatically a full project-management suite; advanced project planning can be added as a separately scoped capability.

## Roles

- Task Admin: configures task settings, categories, workflows and access.
- Team Manager: creates and assigns tasks to permitted teams, reviews progress and approves completion where required.
- Staff Member: views assigned tasks, updates status/progress, comments and submits work.
- Observer (optional): read-only access to explicitly shared tasks.

## Dashboard experiences

### Manager dashboard
- Tasks assigned by me.
- Tasks by status.
- Overdue tasks.
- Due today and this week.
- Team workload.
- Tasks awaiting review.
- Completion trend.

### Staff dashboard
- My tasks.
- Due today.
- Upcoming tasks.
- Overdue tasks.
- Tasks awaiting my update.
- Recently completed.
- Announcements or priority notices if enabled.

### Task Admin dashboard
- Organization-wide task volume.
- Workload by department/team.
- Task completion and overdue trends.
- Workflow and category configuration.
- Audit and activity overview.

## Task creation and assignment

Fields:
- Task title (required).
- Description and instructions.
- Assignee (user or permitted team).
- Creator.
- Department/team scope.
- Priority: low, medium, high, urgent.
- Status: to do, in progress, blocked, in review, completed, cancelled.
- Start date and due date.
- Checklist/subtasks.
- Attachments.
- Labels/category.
- Optional related record (for example CRM lead, HR employee or equipment asset) only when the user has access to both modules and the related record.

## Task workflow

1. Authorized manager creates a task.
2. Assign to an individual or team within their scope.
3. Assignee receives an in-app notification (and external notification only if configured).
4. Staff member opens task, reviews instructions and checklist.
5. Staff member updates status, progress and comments.
6. If review is required, submit task for review.
7. Manager approves completion or returns it with feedback.
8. Task is marked completed only according to configured workflow.
9. Activity history records assignment, status, due-date and approval changes.

## Screens

- Task overview.
- Board/Kanban view.
- List/table view.
- Calendar view.
- My Tasks.
- Assigned by Me.
- Task detail with activity timeline.
- Create/edit task drawer or page.
- Team workload.
- Task categories and workflow settings.
- Reports and exports.

## Task detail

Tabs/sections:
- Description and instructions.
- Assignee and creator.
- Dates, priority and status.
- Checklist/subtasks.
- Comments and attachments.
- Activity timeline.
- Review/approval panel if enabled.
- Related records when permitted.

## Filters and views

- Status, priority, assignee, creator, department/team, due date, category and label.
- Saved views may be added if supported by backend.
- Board drag-and-drop must be permission-gated and have an accessible keyboard alternative.
- Calendar must use the tenant timezone.
- Bulk assignment and bulk status changes require explicit permission and confirmation.

## Permissions

Example permissions:
- `staff_tasks.task.read`
- `staff_tasks.task.create`
- `staff_tasks.task.update`
- `staff_tasks.task.assign`
- `staff_tasks.task.delete`
- `staff_tasks.task.comment`
- `staff_tasks.task.submit_for_review`
- `staff_tasks.task.approve`
- `staff_tasks.task.export`
- `staff_tasks.settings.manage`

A staff member normally sees only tasks assigned to them or explicitly shared with them. Managers see only the teams/departments within their authorized scope. The backend must enforce all these rules.

## Notifications

- Task assigned.
- Due date approaching.
- Task overdue.
- Comment/mention added.
- Task submitted for review.
- Task approved or returned.
- Assignment or due date changed.

Notification delivery is backend-controlled. The frontend displays notification preferences and delivery status only when the API provides them.

## Demo data

Use the fictional `demoTasks` fixture in `12-demo-data-and-api-contracts.md`. Provide demo states for to-do, in-progress, blocked, in-review, completed and overdue tasks. All demo content must be labeled and isolated from production.
