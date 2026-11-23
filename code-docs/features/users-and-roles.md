---
title: "Users and roles"
summary: "Accounts with password plus authenticator sign-in, application roles, per-project roles and board overrides, personal tokens and security events."
type: "feature"
tags: ["feature", "users", "auth", "permissions"]
aliases: ["TT-007", "TT-026", "TT-036", "ADR-0003", "ADR-0004"]
related: ["[[features/running-the-stack]]", "[[features/connect-claude-code]]", "[[features/assignee-and-personal-projects]]", "[[svc-permissions]]", "[[svc-auth]]", "[[svc-users]]", "[[svc-memberships]]", "[[svc-tokens]]", "[[ui-admin]]", "[[ui-auth]]", "[[0003-authenticate-with-sessions-and-personal-tokens]]", "[[0004-authorize-with-two-role-levels]]", "[[0005-adopt-argon2-pyotp-segno-and-cryptography]]"]
source: ["backend/app/services/permissions.py", "backend/app/services/auth.py", "backend/app/services/users.py", "backend/app/services/memberships.py", "backend/app/services/tokens.py", "backend/app/services/audit.py", "backend/app/auth.py", "backend/app/api/auth.py", "backend/app/api/users.py", "backend/app/api/tokens.py", "frontend/src/features/admin/Users.tsx", "frontend/src/features/auth/SignIn.tsx"]
updated: 2026-11-23
---

# Users and roles

## What it does

Every person has an account with a username and a password. There is no email address anywhere. Each
sign-in needs the password and a code from the person's authenticator app.

Application roles, set by an application admin on the **Administration** page:

- **Admin**: manages accounts, creates projects and reads the security events. An admin has no access to
  a project unless it is given a project role.
- **User**: works in the projects it is a member of.
- **Auditor**: reads every project (except other people's personal boards) and the security events, and
  changes nothing. No membership is needed.

Project roles, set by a project admin under the project's **Members** settings (pick a person from the
list), or by an application admin from the **Administration** page:

- **Admin**: everything in the project, including members, boards, columns, custom fields and tag colours.
- **Editor**: creates and changes tasks, ideas and links, and works with Claude sessions.
- **Reviewer**: reads, and comments on tasks.
- **Auditor**: reads only.

A project admin can also give someone a different role on one board: editor, reviewer or auditor. That
role replaces the project role on that board only. Boards have no admin role; project admins run them.

Rules that follow from these:

- Only application admins create projects. The first project admin is optional: it is filled in with
  you, and an empty field creates a project with no members yet.
- An application admin sees the content only of the projects it is a member of, but manages who has
  access to every project from the **Administration** page. Giving itself a role there opens the
  project, and the grant is a security event like any other.
- A project you cannot see does not exist for you: the app answers "not found".
- A disabled account cannot sign in, and its sessions end at once. Enabling it gives everything back.
- Removing someone from the application is a second step, after disabling: **Remove** (in the person's
  panel on the Administration page) takes them out of every project and board. The account itself stays, so tasks,
  comments and history keep the name; enabling it later gives no project back.
- Nobody can disable or remove their own account, and the last enabled application admin stays. The
  screens grey these actions out and say why.
- A project may have no project admin: its last admin can be demoted or removed, or leave, after a
  confirmation that says so. The Administration page's **Access** view marks such a project **No admin**, and
  application admins give it one there.

The **Administration** page (in your account menu, under Administration) has two views. **Users** lists
everyone with their role, status and projects. Search by name, and turn on **Show removed** to see removed
accounts. Click a person to open their panel: application role, password and
authenticator resets, disable or enable, their role in each project, **Add to projects** (several at once),
and remove. The **Access** view shows people by projects with a role picker in each cell.

## How it works

- **Principal.** Every caller becomes a principal (user, application role, channel `ui`/`api`/`claude`, [`principal`](../modules/svc-principal.md)) before any service runs. Browsers use the `tt_session_<tag>` cookie with `X-CSRF-Token` on writes; scripts and Claude use a personal token as bearer. There is no shared token ([ADR-0003](../adr/0003-authenticate-with-sessions-and-personal-tokens.md)).
- **Sign-in.** [`auth`](../modules/svc-auth.md): password (Argon2id via [`passwords`](../modules/svc-passwords.md)), then a TOTP code or a recovery code ([`totp`](../modules/svc-totp.md)); five failures lock an account 15 minutes. Sessions are rows hashed with SHA-256, 12 h fixed at sign-in; a 401 is never retried and shows the sign-in page at once (TT-053).
- **Roles.** Two levels ([ADR-0004](../adr/0004-authorize-with-two-role-levels.md)): application roles (admin, user, auditor) and project roles (admin, editor, reviewer, auditor) with per-board overrides ([`memberships`](../modules/svc-memberships.md)). Access is decided only in [`permissions`](../modules/svc-permissions.md) (`authorize`, `visible_clause`); routers, MCP tools and the UI never decide. A project the person cannot see is a 404.
- **Access screens.** Project access is changed from Settings > Members, the user panel and the Access view, all through the same members API; removing access always asks first. Application admins manage access to every project through `projects.get_project_for_access`, which opens members, never content.
- **Leaving.** Disable (signs out, revokes tokens, keeps memberships), then remove (only on a disabled account: drops every membership, one `user.removed` event). Nobody disables or removes themselves, and the last enabled application admin stays ([`users`](../modules/svc-users.md)).
- **Tokens.** [`tokens`](../modules/svc-tokens.md): `tt_` plus 32 random bytes, shown once, kept as a hash.
- **Audit.** Security events go through [`audit`](../modules/svc-audit.md)`.security_event` with ids and action names only; `activity_log` is append-only, enforced by a trigger.

## Source and tests

Source:

- [`backend/app/services/permissions.py`](../../backend/app/services/permissions.py)
- [`backend/app/services/auth.py`](../../backend/app/services/auth.py)
- [`backend/app/services/users.py`](../../backend/app/services/users.py)
- [`backend/app/services/memberships.py`](../../backend/app/services/memberships.py)
- [`backend/app/services/tokens.py`](../../backend/app/services/tokens.py)
- [`backend/app/services/audit.py`](../../backend/app/services/audit.py)
- [`backend/app/auth.py`](../../backend/app/auth.py)
- [`backend/app/api/auth.py`](../../backend/app/api/auth.py)
- [`backend/app/api/users.py`](../../backend/app/api/users.py)
- [`backend/app/api/tokens.py`](../../backend/app/api/tokens.py)
- [`frontend/src/features/admin/Users.tsx`](../../frontend/src/features/admin/Users.tsx)
- [`frontend/src/features/auth/SignIn.tsx`](../../frontend/src/features/auth/SignIn.tsx)

Module pages: [permissions](../modules/svc-permissions.md), [auth](../modules/svc-auth.md), [users](../modules/svc-users.md), [memberships](../modules/svc-memberships.md), [tokens](../modules/svc-tokens.md), [audit](../modules/svc-audit.md), [passwords](../modules/svc-passwords.md), [totp](../modules/svc-totp.md), [crypto](../modules/svc-crypto.md), [ui admin](../modules/ui-admin.md), [ui auth](../modules/ui-auth.md), [ui settings](../modules/ui-settings.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Connection and roles* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)
- [`backend/tests/test_accounts.py`](../../backend/tests/test_accounts.py)
- [`backend/tests/test_signin.py`](../../backend/tests/test_signin.py)
- [`backend/tests/test_users.py`](../../backend/tests/test_users.py)
- [`backend/tests/test_tokens.py`](../../backend/tests/test_tokens.py)
- [`backend/tests/test_audit.py`](../../backend/tests/test_audit.py)
- [`backend/tests/test_user_removal.py`](../../backend/tests/test_user_removal.py)
- [`backend/tests/test_project_access.py`](../../backend/tests/test_project_access.py)
- [`e2e/tests/sign-in.spec.ts`](../../e2e/tests/sign-in.spec.ts)
- [`e2e/tests/users.spec.ts`](../../e2e/tests/users.spec.ts)
- [`e2e/tests/user-access.spec.ts`](../../e2e/tests/user-access.spec.ts)
- [`e2e/tests/user-menu.spec.ts`](../../e2e/tests/user-menu.spec.ts)
- [`e2e/tests/members.spec.ts`](../../e2e/tests/members.spec.ts)
- [`e2e/tests/tokens.spec.ts`](../../e2e/tests/tokens.spec.ts)
- [`e2e/tests/audit.spec.ts`](../../e2e/tests/audit.spec.ts)
- [`e2e/tests/session-ended.spec.ts`](../../e2e/tests/session-ended.spec.ts)
- [`tests/test_no_shared_token.py`](../../tests/test_no_shared_token.py)

Decisions: [ADR-0003](../adr/0003-authenticate-with-sessions-and-personal-tokens.md), [ADR-0004](../adr/0004-authorize-with-two-role-levels.md), [ADR-0005](../adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md).

See also: [running-the-stack](running-the-stack.md), [connect-claude-code](connect-claude-code.md), [assignee-and-personal-projects](assignee-and-personal-projects.md).
