# 13 — Frontend Architecture and Folder Structure

## Recommended stack

| Concern | Technology |
|---|---|
| Framework | Next.js App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Component primitives | shadcn/ui + Radix UI |
| Icons | Lucide React |
| Server state | TanStack Query |
| Client state | Zustand only for small cross-page UI state |
| Forms | React Hook Form + Zod |
| Tables | TanStack Table |
| Charts | Recharts |
| Dates | date-fns |
| API schema | OpenAPI-generated TypeScript client where possible |
| Mock API | MSW |
| Unit/component tests | Vitest + React Testing Library |
| E2E tests | Playwright |
| Package manager | pnpm |

Do not add a second backend language to the frontend. TypeScript is the application language. Backend services may use Node.js/TypeScript; SQL is used for database work and is not a browser/frontend language.

## Suggested structure

```text
src/
  app/
    (public)/
      page.tsx
      pricing/page.tsx
      modules/page.tsx
    (auth)/
      auth/sign-in/page.tsx
      auth/forgot-password/page.tsx
      auth/accept-invite/[token]/page.tsx
    (platform)/
      platform/layout.tsx
      platform/page.tsx
      platform/organizations/page.tsx
      platform/subscriptions/page.tsx
    (workspace)/
      app/[organizationSlug]/layout.tsx
      app/[organizationSlug]/page.tsx
      app/[organizationSlug]/people/page.tsx
      app/[organizationSlug]/roles/page.tsx
      app/[organizationSlug]/subscription/page.tsx
    (modules)/
      app/[organizationSlug]/hr/...
      app/[organizationSlug]/payroll/...
      app/[organizationSlug]/crm/...
      app/[organizationSlug]/lms/...
      app/[organizationSlug]/recruitment/...
      app/[organizationSlug]/equipment/...
      app/[organizationSlug]/finance/...
      app/[organizationSlug]/reception/...
      app/[organizationSlug]/staff-tasks/...
  components/
    ui/
    shell/
    navigation/
    data-display/
    forms/
    feedback/
    access/
  features/
    auth/
    organizations/
    subscriptions/
    permissions/
    platform/
    hr/
    payroll/
    crm/
    lms/
    recruitment/
    equipment/
    finance/
    reception/
    staff-tasks/
  hooks/
  lib/
    api/
    auth/
    permissions/
    entitlements/
    formatting/
    validation/
  mocks/
    browser.ts
    handlers/
    fixtures/
  types/
  styles/
  tests/
```

## Architectural rules

- Keep domain logic in feature folders, not in giant page components.
- Use Server Components by default for static and server-fetched page composition.
- Use Client Components only for interactive controls, forms, charts requiring browser state and client-side tables.
- Do not pass secrets to Client Components.
- Use a typed API client with a single error normalization strategy.
- Use TanStack Query for interactive server state and cache invalidation.
- Use server-side route/layout checks for initial tenant and access protection, backed by API authorization.
- Avoid duplicating API data in Zustand.
- Use Zod schemas for form input validation, but backend validation remains authoritative.
- Use feature flags only for staged release, not as a replacement for subscription entitlements.
- Keep tenant context explicit in query keys: `["org", organizationId, "hr", "employees", filters]`.
- Clear tenant-scoped caches on organization switch and sign-out.

## Environment variables

Only public, non-secret values may use `NEXT_PUBLIC_` prefix.
Example:
```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
NEXT_PUBLIC_PRODUCT_NAME=Modular Workspace
```
Private server-only variables are configured in deployment and must never be exposed to the browser.

## Code quality

- Enable TypeScript strict mode.
- ESLint + Prettier.
- No `any` unless justified and isolated.
- No unhandled promise rejections.
- No direct fetch calls scattered through UI components; use the API client.
- No fake success responses in production.
- No secrets, credentials or real customer data in fixtures.
