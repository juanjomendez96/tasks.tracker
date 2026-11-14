---
title: "Scope: TT-026 Application admins manage access to every project; a project may have no admin"
summary: "Change type: bug fix and behaviour change (released as fix:, patch). Ticket: TT-026. Status: G1 approved by the maintainer on 2026-11-03."
type: "spec"
status: "done"
tags: ["spec", "tt-026"]
aliases: ["TT-026"]
related: []
updated: 2026-11-03
---

# Scope: TT-026 Application admins manage access to every project; a project may have no admin

_Change type: bug fix and behaviour change (released as `fix:`, patch). Ticket: TT-026. Status: G1 approved by the maintainer on 2026-11-03._

## Goal
An application admin can always grant, change and remove anyone's access to any project, including project
admins and themselves, and a project can exist without a project admin, getting one later. Today a project can
become impossible to manage, and creating one requires naming its admin.

## Problem report (2026-11-03, maintainer)
- The Users page's **Access** view lists only the projects where the viewer is a *project* admin
  (`Users.tsx`, `my_role === "admin"`). Application admins have no rights in projects they are not members of
  (`permissions.py`: "for them it does not exist"). Once an admin leaves a project, or was never its admin, its
  column is gone and nobody outside the project can manage its access.
- A project must keep at least one project admin (`memberships.py` demote and remove, `users.remove_user`): the
  only admin can never be demoted or removed, and the UI locks that cell ("Only admin of this project").
- Creating a project requires `first_admin_username` (`projects.create_project`).

## Decisions (approved as proposed by the maintainer on 2026-11-03)
| # | Question | Proposal |
|---|---|---|
| D1 | What an application admin may do in a project they are not a member of | **Manage its access only**: see it in the Users page (Access view, user panel) and use the members API (list members and candidates, add, change role, remove). They still cannot open its boards, tasks, ideas or analytics unless they give themselves a role. Alternative: full project admin everywhere. |
| D2 | The "one project admin" rule | **Dropped.** Anyone may be demoted or removed even if they are the last project admin, and removing a user from the application no longer stops at "only admin of …". The confirmation warns when the project is left with no admin. |
| D3 | Removing yourself from a project | **Allowed** (project level). The application-level rules stay: nobody disables or removes their own account, and the last enabled application admin stays. |
| D4 | Creating a project | **First admin optional** in the New project dialog, the API and MCP `create_project` (omitted means no admin, the same as the UI; MCP no longer defaults to the caller). |
| D5 | A project with no admin | Project admins' own screens (Settings → Members) are unreachable then; only application admins manage it, from the Users page. The Access view marks a project with no admin ("No admin"). |

## In scope
- Services: application admins pass the `administer` check for **membership operations only** (D1); remove the
  one-admin checks (D2, D3); optional first admin (D4).
- Users page: Access view and user panel list every project for application admins; remove the "Only admin"
  locks; warning and "No admin" marker (D2, D5).
- Settings → Members: remove the "Only admin" lock.
- New project dialog: first admin optional.
- Tests (backend per requirement, e2e with evidence), README, CLAUDE.md, `docs/data-model.md`, `docs/mcp-tools.md`.

## Out of scope
- Application admins reading project content without a role (D1 keeps that out).
- Changing per-board roles from the Users page (stays in Settings → Members).
- Any change to application-level account rules.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`app/services/permissions.py`, `memberships.py`, `projects.py`, `users.py`) | A | Membership rights for application admins; one-admin rules removed; optional first admin. |
| MCP server | A | `create_project`'s `first_admin` optional (D4). |
| Frontend (`features/admin`, `features/settings/Members.tsx`, `NewProjectDialog.tsx`) | A | All projects in the Access view; locks removed; optional first admin. |
| Database | A | None (no migration). |
