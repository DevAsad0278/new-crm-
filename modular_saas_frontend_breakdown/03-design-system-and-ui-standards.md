# 03 — Design System and UI Standards

## Visual direction

Use a premium international B2B SaaS visual language: restrained, clean, dense enough for professional workflows, generous spacing, clear hierarchy and consistent data visualization. Avoid decorative gradients, oversized marketing-style cards inside operational dashboards and excessive colors.

Suggested foundation:
- Neutral canvas: soft grey/off-white.
- Primary: deep forest/ink green or a configurable brand primary.
- Accent: restrained warm gold for highlights, not for every button.
- Success: green; warning: amber; danger: red; info: blue.
- Typography: Inter or Geist Sans. Use tabular numerals for money, metrics and IDs.

## Design tokens

Define tokens as CSS variables and map them to Tailwind:
- `--background`
- `--foreground`
- `--surface`
- `--surface-muted`
- `--border`
- `--primary`
- `--primary-foreground`
- `--secondary`
- `--muted`
- `--success`
- `--warning`
- `--danger`
- `--info`
- `--radius-sm`, `--radius-md`, `--radius-lg`

Do not scatter raw hex values throughout components. Theme tokens should support future tenant branding without allowing tenants to break contrast or accessibility.

## Shared application shell

- Collapsible desktop sidebar with grouped navigation.
- Mobile navigation drawer with focus trapping.
- Top bar: organization switcher, breadcrumbs/page title, global search, help, notifications and user menu.
- Main content: page title, description, primary action, optional filters, content.
- Tenant context must be visible in the shell.
- Super Admin console must have a visually distinct platform context to avoid confusing platform administration with tenant administration.

## Reusable components

Build and document:
- `AppShell`, `PlatformShell`, `TenantShell`
- `Sidebar`, `Topbar`, `Breadcrumbs`, `OrganizationSwitcher`
- `ModuleNavigation`, `ModuleAccessGuard`, `PermissionGuard`
- `VisitorCheckInForm`, `VisitorStatusBadge`, `AppointmentCalendar`, `TaskBoard`, `TaskPriorityBadge`, `TaskActivityTimeline`
- `PageHeader`, `SectionHeader`, `StatCard`
- `DataTable`, `TableToolbar`, `ColumnVisibilityMenu`
- `SearchInput`, `FilterPopover`, `DateRangePicker`
- `StatusBadge`, `AvatarGroup`, `EmptyState`
- `LoadingSkeleton`, `ErrorState`, `AccessDenied`
- `ConfirmDialog`, `DrawerForm`, `DetailPanel`
- `ToastProvider`, `CommandMenu`, `NotificationCenter`
- `FileUploader`, `ExportMenu`, `AuditTimeline`

## Page patterns

### List page
Title and description, primary action, search/filter toolbar, selectable rows, pagination, bulk actions (permission-gated), empty/loading/error states.

### Detail page
Breadcrumbs, entity title and status, actions, overview cards, tabs, activity timeline and related records.

### Create/edit form
Use React Hook Form + Zod. Show inline field errors, unsaved-change warning, pending state and success/failure feedback. Do not clear user-entered data on a failed request.

### Dashboard
Show relevant KPIs, trend context, recent activity and actionable queues. Each widget must be permission-aware and tenant-scoped.

## Responsive behavior

- Desktop: full sidebar and multi-column dashboard.
- Tablet: collapsible sidebar and reduced grid columns.
- Mobile: drawer navigation, stacked filters, card/list presentation for dense tables, bottom-safe action spacing.
- Do not solve mobile layouts by shrinking desktop tables until unreadable.

## Accessibility

Target WCAG 2.2 AA where practical:
- Keyboard-accessible menus, dialogs and tables.
- Visible focus indicators.
- Correct labels and error associations.
- Do not rely on color alone for status.
- Respect reduced-motion preferences.
- Dialogs return focus to their trigger.
