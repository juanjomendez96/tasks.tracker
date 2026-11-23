---
title: "features/admin"
summary: "Users and roles pages: the Administration page with its Users view (the list and its panel) and Access view (people by projects), shared access helpers and the Security events page."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-admin", "admin UI"]
related: ["[[features/users-and-roles]]", "[[architecture]]"]
source: ["frontend/src/features/admin"]
updated: 2026-11-23
---

# frontend/src/features/admin

[Source](../../frontend/src/features/admin) · 4 files

## Responsibility

Users and roles pages: the Administration page with its Users view (the list and its panel) and Access view (people by projects), shared access helpers and the Security events page.

## Files

| File | What it holds |
|---|---|
| [`SecurityEvents.tsx`](../../frontend/src/features/admin/SecurityEvents.tsx) | Exports `SecurityEvents`. |
| [`UserPanel.tsx`](../../frontend/src/features/admin/UserPanel.tsx) | Exports `APP_ROLES`, `Status`, `UserPanel`. |
| [`Users.tsx`](../../frontend/src/features/admin/Users.tsx) | Exports `Users`. |
| [`access.tsx`](../../frontend/src/features/admin/access.tsx) | Exports `PROJECT_ROLES`, `roleLabel`, `NoAdminWarning`, `field`, `adminCounts`, `roleIn`, `useProjectAccess`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAccessProjects`, `useDialogParam`, `useInvalidating`, `useMe`, `useProjectAccess`, `useSecurityEvents`, `useSetSearchParam`, `useUsers`, `addMember`, `removeMember`, `removeUser`, `resetMfa`, `resetPassword`, `setMemberRole`, `updateUser`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/users.spec.ts`](../../e2e/tests/users.spec.ts)
- [`e2e/tests/audit.spec.ts`](../../e2e/tests/audit.spec.ts)
- [`e2e/tests/user-access.spec.ts`](../../e2e/tests/user-access.spec.ts)
- [`e2e/tests/user-menu.spec.ts`](../../e2e/tests/user-menu.spec.ts)
- [`e2e/tests/members.spec.ts`](../../e2e/tests/members.spec.ts)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [Architecture](../architecture.md)
