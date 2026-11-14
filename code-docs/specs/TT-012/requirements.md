---
title: "Requirements: TT-012"
summary: "Requirements of TT-012: Remove a user from the application; Never leave a project without an admin; Never disable or remove yourself, or the last application. and 12 more."
type: "spec"
status: "done"
tags: ["spec", "tt-012"]
aliases: ["TT-012"]
related: []
updated: 2026-11-03
---

# Requirements: TT-012

_One heading per requirement. Ids are `REQ-TT-012-NN` and never reused. EARS wording ("shall").
Status: draft for gate G2 (pending maintainer approval). Total: 15 requirements._

### REQ-TT-012-01: Remove a user from the application
- **Statement:** WHEN an application admin removes a disabled user, the system shall, in one transaction, delete all the user's project and board memberships, end any sessions and pending sign-ins, and revoke any personal tokens, keeping the account row and leaving it disabled.
- **Type:** security
- **Source:** scope.md D1; RISK-TT-012-03 control
- **Acceptance criteria:**
  - Afterwards the user is listed as removed (disabled, `removed: true`), is a member of no project and no board, and every token they had is revoked.
  - A session cookie or token of the user that worked before the removal is refused (401) after it.
  - Their tasks, comments, notes and activity rows still show their username.
  - Only application admins may remove (others get 403).

### REQ-TT-012-02: Never leave a project without an admin
- **Superseded (2026-11-03):** by REQ-TT-026-03 (TT-026 D2): removing a project's only admin is allowed. Its test now checks the new rule.
- **Statement:** IF the user to remove is the only project admin of one or more projects, THEN the system shall refuse the removal with HTTP 422, name those projects, and change nothing.
- **Type:** data integrity
- **Source:** scope.md D4; RISK-TT-012-02 control
- **Acceptance criteria:**
  - The error message lists the project names.
  - The user's account, memberships, sessions and tokens are unchanged.

### REQ-TT-012-03: Never disable or remove yourself, or the last application admin
- **Statement:** IF the user to disable or remove is the caller, or disabling would leave no enabled application admin, THEN the system shall refuse the request with HTTP 422 and change nothing.
- **Type:** safety
- **Source:** scope.md D3; RISK-TT-012-01 control
- **Acceptance criteria:**
  - Disabling yourself and removing yourself are refused with a message that says why.
  - Disabling the last enabled application admin stays refused (existing rule, kept).

### REQ-TT-012-04: Record removals as security events
- **Statement:** WHEN a user is removed from the application, the system shall record one `user.removed` security event with the user id, the actor and the ids of the projects they left, and no other personal data.
- **Type:** security
- **Source:** CLAUDE.md (security events carry ids only); RISK-TT-012-06 control
- **Acceptance criteria:**
  - The event appears in Security events with the actor.
  - The payload holds only ids.

### REQ-TT-012-05: Enable a removed user
- **Statement:** WHEN an application admin enables a removed user, the system shall enable the account without any project membership.
- **Type:** functional
- **Source:** scope.md D2; RISK-TT-012-04 control
- **Acceptance criteria:**
  - The enabled user can sign in and sees no project until access is granted.
  - Enabling a disabled (not removed) user keeps their memberships, as today.

### REQ-TT-012-06: List each user's projects
- **Changed (2026-11-03):** by REQ-TT-026-06: every project the person is in, not only those the caller can see.
- **Statement:** WHEN an application admin lists users, the system shall return, for each user, the projects they are a member of with their role, limited to projects the caller can see, and whether the account is removed.
- **Type:** functional
- **Source:** scope.md (rows show the projects)
- **Acceptance criteria:**
  - Each user has `projects: [{project_id, name, role}]`.
  - A project the caller is not a member of is not listed.
  - `removed` is true when the account is disabled and a member of no project (in any project, visible or not).

### REQ-TT-012-07: People who can be added to a project
- **Statement:** WHEN a project admin asks for the people who can be added to a project, the system shall return the active users who are not members of it, with id, username and display name only.
- **Type:** functional
- **Source:** scope.md (Members picker); RISK-TT-012-05 control
- **Acceptance criteria:**
  - Disabled users and current members are not returned.
  - A non-member gets 404; a member who is not a project admin gets 403.

### REQ-TT-012-08: Confirm every removal
- **Statement:** WHEN a person asks to remove a user from a project or from the application, the UI shall ask for confirmation stating what will happen before it sends the request.
- **Type:** usability
- **Source:** scope.md; RISK-TT-012-04 control
- **Acceptance criteria:**
  - Cancelling sends no request.
  - The application removal dialog says the person loses every project and board, and that enabling them later gives no project back.

### REQ-TT-012-09: Find people on the Users page
- **Statement:** WHILE the Users page is open, the UI shall filter the list by the text typed in the search box (username or display name) and hide removed accounts unless "Show removed" is on; disabled accounts stay listed and marked.
- **Type:** usability
- **Source:** scope.md (Users page)
- **Acceptance criteria:**
  - Removed accounts are hidden on first load and shown with the switch.
  - Each row shows role, status and one chip per project with the role.

### REQ-TT-012-10: One panel per user
- **Statement:** WHEN an application admin opens a user from the Users page, the UI shall show one panel with the account (role, status, reset password, reset authenticator), their project access, and the remove action.
- **Type:** usability
- **Source:** scope.md (user panel)
- **Acceptance criteria:**
  - The row no longer carries separate action buttons.
  - Every action that existed on the row is reachable in the panel.

### REQ-TT-012-11: Add a user to several projects at once
- **Statement:** WHEN an application admin picks several projects and one role in the user panel and confirms, the UI shall add the user to each picked project with that role and report any project that failed.
- **Type:** functional
- **Source:** scope.md (project access)
- **Acceptance criteria:**
  - Only projects the admin administers and the user is not in are offered.
  - A failure on one project is shown by name and does not undo the others.

### REQ-TT-012-12: Access view
- **Statement:** WHERE the Access view of the Users page is selected, the UI shall show a table of active people by the projects the admin administers, with a role picker ("No access" or a role) in each cell that applies the change.
- **Type:** usability
- **Source:** scope.md (Access view)
- **Acceptance criteria:**
  - Changing a cell to a role grants or changes it; to "No access" asks for confirmation (REQ-TT-012-08) and removes it.

### REQ-TT-012-13: Pick a person to add in project settings
- **Statement:** WHEN a project admin adds a member in Settings → Members, the UI shall offer the people from REQ-TT-012-07 to pick from instead of a free-text username.
- **Type:** usability
- **Source:** scope.md (Members picker)
- **Acceptance criteria:**
  - The picker filters as you type and shows username and display name.

### REQ-TT-012-14: Show why an admin cannot be removed
- **Statement:** IF an action would leave a project without a project admin or the application without an enabled application admin, THEN the UI shall disable that control and say why next to it.
- **Type:** usability
- **Source:** scope.md; RISK-TT-012-01 and RISK-TT-012-02 controls (the server rules stay in REQ-TT-012-02 and REQ-TT-012-03)
- **Acceptance criteria:**
  - The only admin of a project cannot be demoted or removed from it in Members, in the user panel or in the Access view, and the reason is visible.
  - The signed-in admin has no active Disable or Remove action on their own account, and the last enabled application admin no active Disable, each with the reason visible.
  - Remove is offered only on disabled accounts; on an enabled account the panel says to disable first.

### REQ-TT-012-15: Remove only after disabling
- **Statement:** IF an application admin asks to remove a user whose account is enabled, THEN the system shall refuse with HTTP 422 saying the account must be disabled first, and change nothing.
- **Type:** safety
- **Source:** scope.md D2; RISK-TT-012-04 control
- **Acceptance criteria:**
  - The message says to disable the account first.
  - Memberships of the enabled user are unchanged.
