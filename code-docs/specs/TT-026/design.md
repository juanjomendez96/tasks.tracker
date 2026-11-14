---
title: "Design: TT-026"
summary: "Status: G2+G3 approved by the maintainer on 2026-11-03. No migration."
type: "spec"
status: "done"
tags: ["spec", "tt-026"]
aliases: ["TT-026"]
related: []
updated: 2026-11-03
---

# Design: TT-026

_Status: G2+G3 approved by the maintainer on 2026-11-03. No migration._

## Backend
- **`projects.get_project_for_access(db, principal, ref)`**: the project if the caller is an application admin
  (any project that exists), else `get_project(..., "administer")` as today. Used only by `services/memberships.py`
  for `list_members`, `member_candidates`, `add_member`, `set_member_role` and `remove_member` (REQ-01). Nothing
  else changes its check (REQ-02). Board roles (`set_board_member`) keep needing project admin: out of scope.
- **One-admin rule removed** (REQ-03, -04): `_admins` and its two checks go from `memberships.py`; the "only admin
  of" block goes from `users.remove_user`.
- **Users list** (REQ-06): `users._out` drops `visible_clause` (only application admins call it), so each
  `UserOut.projects` has every project the person is in.
- **`GET /projects/access`** (new, application admins only, 403 otherwise): every project as
  `{id, name, slug, admins}` (`admins` = number of project admins), sorted by name. The Users page's Access view
  and user panel use it instead of the projects the viewer administers. Added before `/projects/{ref}` routes.
- **Create without an admin** (REQ-05): `create_project` only adds a membership when `first_admin_username` is
  given (still validated). MCP `create_project(first_admin=None)` passes it through; no default to the caller.

## Frontend
- `api.accessProjects()` + `useAccessProjects()` (query key `projects`, so it refreshes with them).
- `Users.tsx` / `UserPanel.tsx`: use `useAccessProjects()`; header of a project with `admins === 0` shows
  "No admin" (REQ-06); remove the `onlyAdmin` disabling and `ONLY_ADMIN` (REQ-07).
- `access.tsx`: `useProjectAccess().change` asks first also when the change demotes the project's last admin;
  the confirmation adds "<project> will have no project admin." when the person is its last admin. `adminCounts`
  is replaced by the `admins` count from `GET /projects/access`.
- `Settings → Members`: drop the "Only admin" lock (the existing remove confirmation adds the same warning).
- `NewProjectDialog`: "First project admin (optional)"; empty sends no `first_admin_username`.

## Tests (written first)
- Backend `tests/test_project_access.py`: REQ-01 (non-member app admin manages members; others keep 404/403),
  REQ-02 (content still 404), REQ-03 (demote/remove last admin, remove_user of a sole admin), REQ-04 (remove
  yourself), REQ-05 (API and MCP without an admin), `GET /projects/access`. Old tests that asserted the one-admin
  rule are rewritten to the new rule.
- e2e `user-access.spec.ts`: a project the run account is not in has its Access column and can be granted
  (REQ-06), "No admin" marker, last-admin warning (REQ-07), new project without admin (REQ-05); evidence
  screenshots.

## Docs
README (access rules), CLAUDE.md (Accounts, roles and auth), `docs/data-model.md`, `docs/mcp-tools.md` (REQ-08).
