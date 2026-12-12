# 07 — Organization Workspace

## Workspace overview

The tenant landing page adapts to the modules the organization has subscribed to and the current user's permissions.

Common widgets:
- Organization profile completion.
- Active modules.
- Team size and seat usage.
- Pending invitations.
- Pending approvals relevant to the user.
- Recent activity.
- Subscription renewal/usage notices.

Module-specific widgets appear only when entitlement and permission checks pass.

## Organization settings

Sections:
- General: organization name, logo, industry and contact details.
- Localization: country, timezone, language, currency, date/number format.
- Team: members, invitations and departments.
- Roles and permissions.
- Modules and subscription.
- Notifications preferences.
- Security settings.
- Integrations (only configured integrations).
- Audit log.

## Organization profile

Editable fields must be validated by the API. Logo upload should include file type/size validation and upload progress. Provide preview, replace and remove states.

## Notifications

Notification center supports:
- Unread count.
- Category and date filters.
- Mark one/all as read.
- Deep link to the relevant record.
- Empty, loading and failure states.

Never expose another tenant's notification, even if its identifier is guessed.
