---
title: "Requirements: TT-026"
summary: "Requirements of TT-026: Application admins manage access to every project; Access rights do not open the project's content; A project may have no project admin and 5 more."
type: "spec"
status: "done"
tags: ["spec", "tt-026"]
aliases: ["TT-026"]
related: []
updated: 2026-11-03
---

# Requirements: TT-026

_One heading per requirement. Ids are `REQ-TT-026-NN` and never reused. EARS wording ("shall").
Status: G2 approved by the maintainer on 2026-11-03. Total: 8 requirements._

### REQ-TT-026-01: Application admins manage access to every project
- **Statement:** WHEN an application admin lists the members or member candidates of any project, or adds, changes or removes a project member, the system shall allow it whether or not the admin is a member of that project.
- **Type:** functional
- **Source:** scope.md D1; maintainer report 2026-11-03
- **Acceptance criteria:**
  - An application admin who is not a member gets 200/201/204 from the members API of a project (list, candidates, add, role, remove).
  - A person who is not an application admin keeps today's answers: 404 when not a member, 403 when a member below project admin.
  - Each change is recorded as today (`membership.changed` / `membership.removed` with the actor).

### REQ-TT-026-02: Access rights do not open the project's content
- **Statement:** WHILE an application admin has no role in a project, the system shall keep the project's boards, tasks, ideas, canvas, roadmap, analytics and settings other than members hidden from them (404), as today.
- **Type:** security
- **Source:** scope.md D1; RISK-TT-026-01 control
- **Acceptance criteria:**
  - Without a membership, `GET /projects/{id}`, its boards, tasks and analytics answer 404 to an application admin, and the project is not in their sidebar.
  - After the admin gives themselves a role, they get exactly that role's rights.

### REQ-TT-026-03: A project may have no project admin
- **Statement:** WHEN a project's last project admin is demoted or removed, by anyone allowed to manage its access, the system shall make the change.
- **Type:** functional
- **Source:** scope.md D2
- **Acceptance criteria:**
  - Demoting or removing the only project admin succeeds; the project then has no admin.
  - Removing a disabled user from the application (`POST /users/{id}/remove`) no longer refuses because they are a project's only admin.
  - The "a project must keep at least one project admin" and "is the only admin of" errors are gone.

### REQ-TT-026-04: Leaving a project yourself
- **Statement:** WHEN a person allowed to manage a project's access removes or demotes their own membership, the system shall make the change; the application-level rules (REQ-TT-012-03) stay unchanged.
- **Type:** functional
- **Source:** scope.md D3
- **Acceptance criteria:**
  - A project admin can remove themselves from the project (and then no longer sees it, unless they are an application admin managing access).
  - Disabling or removing your own account, and disabling the last enabled application admin, are still refused.

### REQ-TT-026-05: Create a project without an admin
- **Statement:** WHEN an application admin creates a project without naming a first project admin, the system shall create it with no members; WHEN one is named, it shall make that person its admin as today.
- **Type:** functional
- **Source:** scope.md D4
- **Acceptance criteria:**
  - `POST /projects` without `first_admin_username` (or with an empty one) returns 201 and the project has no members.
  - MCP `create_project` without `first_admin` creates a project with no admin (no longer the caller).
  - An unknown or disabled `first_admin_username` is still refused (422).
  - The New project dialog creates a project with the first admin left empty.

### REQ-TT-026-06: Every project on the Users page
- **Statement:** WHERE the viewer is an application admin, the Users page's Access view and user panel shall list every project, including projects with no members, and mark a project that has no project admin.
- **Type:** functional (UI)
- **Source:** scope.md D1, D5; maintainer report 2026-11-03
- **Acceptance criteria:**
  - A project the admin is not a member of has its column in the Access view and a row in each user's panel.
  - Each person's project chips on the Users page show every project they are in.
  - A project with no admin shows "No admin" in the Access view.

### REQ-TT-026-07: No "only admin" locks; warn instead
- **Statement:** WHEN a change in the UI would leave a project with no project admin, the system shall ask for confirmation and say that the project will have no admin, instead of disabling the control.
- **Type:** functional (UI)
- **Source:** scope.md D2
- **Acceptance criteria:**
  - No control shows "Only admin of this project" or is disabled for that reason (Access view, user panel, Settings → Members).
  - Removing or demoting the last admin opens a confirmation that names the project and says it will have no admin; cancelling changes nothing.

### REQ-TT-026-08: Documentation
- **Statement:** The README, CLAUDE.md, `docs/data-model.md` and `docs/mcp-tools.md` shall describe the new access rules.
- **Type:** documentation
- **Source:** AGENTS.md definition of done
- **Acceptance criteria:**
  - No document still says a project must keep an admin or that an application admin cannot see a project's access.
