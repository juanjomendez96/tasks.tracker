---
title: "Requirements: TT-036"
summary: "Requirements of TT-036: People reads are admin-only on the server; Admins keep People; No Analytics link or tab for non-admins and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-036"]
aliases: ["TT-036"]
related: []
updated: 2026-11-06
---

# Requirements: TT-036

_EARS wording. Status: G2 approved (relayed, 2026-11-06); REQ-TT-036-01 and 04 amended for D1 (c)
"404 for all Analytics" as the maintainer decided at that gate. Total: 5 requirements._

### REQ-TT-036-01: People reads are admin-only on the server
- **Statement:** IF a person who is not an admin of the project reads the People figures or a person drill-down (`GET /projects/{ref}/analytics/people`, the `person_*` drill kinds, MCP `get_people`), THEN the application shall answer 404, including for the person's own row.
- **Type:** security (authorization)
- **Source:** ticket, maintainer's decision; scope.md D1
- **Acceptance criteria:**
  - An editor, a reviewer and an auditor of the project each get 404 on People and on `person_done` for themselves, for an admin and for `claude`.
  - An application auditor who is not a member, and an outsider, get 404.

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

### REQ-TT-036-04: MCP follows the services
- **Statement:** IF a non-admin calls an analytics or report MCP tool (`get_kpis`, `get_kpi_tasks`, `get_flow`, `get_blockers`, `get_forecast`, `get_milestone_forecasts`, `get_people`, `export_analytics_csv`, the report schedule and run tools), THEN it shall fail with a `ToolError` saying the project was not found; for a project admin `get_people` shall return every row.
- **Type:** functional
- **Source:** ticket, tests; scope.md D1
- **Acceptance criteria:**
  - Each listed tool as an editor raises a `ToolError` matching "not found"; `get_people` as an admin returns the rows.

### REQ-TT-036-05: Every analytics read answers 404 below admin
- **Statement:** IF a project member who is not a project admin (editor, reviewer, auditor, or an application admin who is only an editor of the project) calls any analytics endpoint (KPIs, drill, flow, blockers, forecasts, CSV export) or any report schedule or run route, THEN the application shall answer 404, as it does for a person who is not a member; other areas of the application shall keep answering 403 to roles that are too low.
- **Type:** security (authorization)
- **Source:** scope.md D1 (maintainer, G1)
- **Acceptance criteria:**
  - The TT-009, TT-018, TT-019, TT-021, TT-022 and TT-023 role tests assert 404 for every role below admin and for the application admin who is only an editor.
  - A non-analytics admin-only action (e.g. a non-admin's project settings change) still answers 403.
