# 12 — Demo Data and API Contracts

## Demo data rules

Demo data is for local development, design review and automated tests only.
- Put fixtures in `src/mocks/` or a dedicated mock service worker.
- Label the environment visibly with a `DEMO` indicator.
- Use fictional names, domains, phone numbers and records.
- Never seed demo data into production.
- Never show demo records as if they were live customer data.
- Use deterministic IDs and dates so screenshots and tests are repeatable.
- Provide empty-state fixtures as well as populated fixtures.
- Do not hardcode demo arrays inside production page components.

## Demo organizations

| Organization | Industry | Modules |
|---|---|---|
| Northstar Learning Group | Education | LMS, HR, Payroll |
| Vertex Digital Studio | Software | HR, Payroll, CRM, Equipment |
| Meridian Trade Partners | Services | CRM, Recruitment, Finance, Reception, Staff Tasks |

## Demo users

| User | Organization | Role |
|---|---|---|
| Alex Morgan | Northstar Learning Group | Organization Owner |
| Sara Khan | Northstar Learning Group | LMS Admin |
| Omar Reed | Northstar Learning Group | Trainer |
| Maya Patel | Northstar Learning Group | Student |
| Daniel Brooks | Vertex Digital Studio | HR Manager |
| Lina Ahmed | Vertex Digital Studio | Employee |
| Noah Williams | Meridian Trade Partners | CRM Manager |
| Eva Chen | Meridian Trade Partners | Accountant |

Use reserved fictional email domains such as `example.com` and clearly fake phone numbers in fixtures. Never use real personal data.

## Demo records

### HR employee fixture
```ts
export const demoEmployees = [
  {
    id: "emp_demo_001",
    organizationId: "org_northstar",
    employeeCode: "NS-1001",
    name: "Jordan Lee",
    email: "jordan.lee@example.com",
    department: "Learning Operations",
    designation: "Program Coordinator",
    status: "active",
    joinedAt: "2025-03-10"
  },
  {
    id: "emp_demo_002",
    organizationId: "org_northstar",
    employeeCode: "NS-1002",
    name: "Taylor Morgan",
    email: "taylor.morgan@example.com",
    department: "Administration",
    designation: "Office Manager",
    status: "on_leave",
    joinedAt: "2024-11-04"
  }
] as const;
```

### Subscription fixture
```ts
export const demoSubscription = {
  id: "sub_demo_001",
  organizationId: "org_northstar",
  planName: "Professional",
  status: "active",
  billingInterval: "monthly",
  currency: "USD",
  modules: [
    { key: "lms", status: "active" },
    { key: "hr", status: "active" },
    { key: "payroll", status: "active" }
  ],
  limits: {
    seats: 50,
    students: 500,
    storageGb: 100
  },
  currentPeriodEnd: "2027-01-12"
} as const;
```

### LMS course fixture
```ts
export const demoCourses = [
  {
    id: "course_demo_001",
    organizationId: "org_northstar",
    title: "Workplace Communication",
    trainerName: "Omar Reed",
    status: "published",
    enrolledStudents: 86,
    completionRate: 72
  },
  {
    id: "course_demo_002",
    organizationId: "org_northstar",
    title: "Introduction to Project Planning",
    trainerName: "Omar Reed",
    status: "published",
    enrolledStudents: 64,
    completionRate: 58
  }
] as const;
```

### Reception visitor fixture
```ts
export const demoVisitors = [
  {
    id: "visitor_demo_001",
    organizationId: "org_meridian",
    visitorName: "Casey Rivera",
    company: "Rivera Consulting",
    hostName: "Morgan Ellis",
    purpose: "Project meeting",
    status: "checked_in",
    checkedInAt: "2026-12-12T09:30:00Z"
  },
  {
    id: "visitor_demo_002",
    organizationId: "org_meridian",
    visitorName: "Jamie Park",
    company: "Independent",
    hostName: "Avery Brooks",
    purpose: "Document drop-off",
    status: "checked_out",
    checkedInAt: "2026-12-11T14:10:00Z",
    checkedOutAt: "2026-12-11T14:25:00Z"
  }
] as const;
```

### Staff task fixture
```ts
export const demoTasks = [
  {
    id: "task_demo_001",
    organizationId: "org_meridian",
    title: "Prepare monthly client report",
    description: "Compile the approved sales and activity figures.",
    assigneeName: "Riley Chen",
    createdByName: "Morgan Ellis",
    priority: "high",
    status: "in_progress",
    dueAt: "2026-12-16",
    progress: 60
  },
  {
    id: "task_demo_002",
    organizationId: "org_meridian",
    title: "Review onboarding checklist",
    description: "Confirm that the new team member has completed setup.",
    assigneeName: "Sam Taylor",
    createdByName: "Morgan Ellis",
    priority: "medium",
    status: "todo",
    dueAt: "2026-12-18",
    progress: 0
  }
] as const;
```

## Typed frontend entities

Use shared types generated from OpenAPI when available. Until then, keep types centralized and versioned.

```ts
export type ModuleKey =
  | "hr" | "payroll" | "crm" | "lms"
  | "recruitment" | "equipment" | "finance";

export type EntitlementStatus =
  | "active" | "trialing" | "past_due"
  | "suspended" | "expired" | "cancelled";

export interface OrganizationSummary {
  id: string;
  slug: string;
  name: string;
  industry: string;
  status: "active" | "suspended";
}

export interface ModuleEntitlement {
  module: ModuleKey;
  status: EntitlementStatus;
  expiresAt?: string;
}

export interface CurrentMembership {
  organizationId: string;
  userId: string;
  roles: string[];
  permissions: string[];
  departmentIds?: string[];
}

export interface CurrentWorkspaceContext {
  organization: OrganizationSummary;
  membership: CurrentMembership;
  entitlements: ModuleEntitlement[];
}
```

## API client expectations

Example endpoint map (final paths must be agreed with backend):
- `GET /api/v1/me`
- `GET /api/v1/organizations`
- `GET /api/v1/organizations/:organizationId/context`
- `GET /api/v1/organizations/:organizationId/modules`
- `GET /api/v1/organizations/:organizationId/members`
- `GET /api/v1/organizations/:organizationId/roles`
- `GET /api/v1/platform/organizations`
- `GET /api/v1/organizations/:organizationId/hr/employees`
- `GET /api/v1/organizations/:organizationId/lms/courses`
- `GET /api/v1/organizations/:organizationId/reception/visitors`
- `POST /api/v1/organizations/:organizationId/reception/visitors/check-in`
- `POST /api/v1/organizations/:organizationId/reception/visitors/:visitorId/check-out`
- `GET /api/v1/organizations/:organizationId/staff-tasks/tasks`
- `POST /api/v1/organizations/:organizationId/staff-tasks/tasks`
- `PATCH /api/v1/organizations/:organizationId/staff-tasks/tasks/:taskId`

All tenant APIs must verify membership and tenant scope on the server. The frontend must not send a tenant ID and assume that makes the request safe.

## Data states

Every data-driven page must implement:
- Initial loading.
- Background refreshing.
- Empty result.
- Filtered result empty.
- API error with retry.
- Permission denied.
- Entitlement unavailable.
- Stale data indicator where relevant.
- Mutation pending and success/failure feedback.

## Mocking strategy

Use MSW to intercept API requests in development and tests. Keep mock handlers aligned with the API contract. Make it easy to turn mocks off; production builds must never enable demo handlers by accident.
