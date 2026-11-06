# Requirements: TT-036

_EARS wording. Status: draft for gate G2. Total: 4 requirements. Status codes follow D1 (a); if the
maintainer picks (b) or (c), REQ-TT-036-01 changes before G2._

### REQ-TT-036-01: People reads are admin-only on the server
- **Statement:** IF a person who is not an admin of the project reads the People figures or a person drill-down (`GET /projects/{ref}/analytics/people`, the `person_*` drill kinds, MCP `get_people`), THEN the application shall refuse it as every other analytics read does: 403 to a project member (editor, reviewer, auditor), 404 to anyone who is not a member, including their own row.
- **Type:** security (authorization)
- **Source:** ticket, maintainer's decision; scope.md D1
- **Acceptance criteria:**
  - An editor, a reviewer and an auditor of the project each get 403 on People and on `person_done` for themselves, for an admin and for `claude`.
  - An application auditor who is not a member and an outsider get 404.
  - An application admin who is only an editor of the project gets 403.

### REQ-TT-036-02: Admins keep People
- **Statement:** WHILE the project's `people_metrics` setting is on, a project admin shall read every row of People (members and active people, Claude last) and every person drill-down; WHILE it is off, People shall answer 404 to the admin.
- **Type:** functional
- **Source:** ticket, acceptance criterion 2
- **Acceptance criteria:**
  - The existing TT-024 tests for admins (rows, order, drills, the setting) still pass; `scope` is gone from the response (D2).

### REQ-TT-036-03: No Analytics link or tab for non-admins
- **Statement:** WHERE the person's role in the project is not admin, the project header shall show no Analytics link, and the Analytics page opened by URL shall show "Analytics is for project admins." and no tabs.
- **Type:** functional
- **Source:** ticket, UI change
- **Acceptance criteria:**
  - As an editor: no "Analytics" link in the header with `people_metrics` on; `/p/<slug>/analytics` shows the message and no `tab` role.
  - As an admin: the link and every tab, People included, as before.

### REQ-TT-036-04: MCP follows the service
- **Statement:** IF a non-admin calls the MCP tool `get_people`, THEN it shall fail with a `ToolError` naming the refusal, and it shall return every row for a project admin.
- **Type:** functional
- **Source:** ticket, tests
- **Acceptance criteria:**
  - `get_people` as an editor raises a `ToolError` (role named, as for `get_kpis`); as an admin it returns the rows.
