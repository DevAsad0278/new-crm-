# 04 — Authentication and Onboarding

## Authentication screens

### Sign in
Fields: email, password, remember-me (optional), show/hide password.
Actions: sign in, forgot password, SSO button only when configured.
States: idle, submitting, invalid credentials, locked/rate-limited, verification required, service error.

### Password reset
- Request reset by email.
- Generic success response to avoid exposing whether an email exists.
- Reset link expired/invalid state.
- New password and confirmation with password policy feedback.

### Invitation acceptance
- Show inviting organization and inviter identity.
- User sets or confirms account credentials.
- Explain requested role and organization.
- Expired/revoked invitation state with a contact-admin action.

## First-time organization onboarding

1. Create account or accept invitation.
2. Verify email if required by the backend.
3. Create organization: name, legal/business name (optional), industry, country, timezone, default currency.
4. Select organization type: business, education/training or other.
5. Choose modules and plan.
6. Review subscription summary, limits, billing interval and trial terms.
7. Complete checkout or activate approved trial.
8. Invite teammates.
9. Assign roles.
10. Land on workspace overview with a setup checklist.

## Organization switcher

A user with multiple memberships can switch organization. Before switching:
- Confirm the target organization is active.
- Fetch its membership, permissions and entitlements.
- Clear tenant-scoped cached queries and transient state.
- Update route and breadcrumb.
- Never reuse the previous tenant's cached records.

## Session UX

- Session expiry warning and re-authentication flow.
- Sign out from current device and all sessions if supported.
- Display active organization and account identity.
- Do not store access tokens in localStorage. Prefer secure, HttpOnly cookie-based sessions managed by the backend/auth provider.
- Frontend must not invent authentication success. Use the server response as source of truth.
