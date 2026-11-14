---
title: "Requirements: TT-022"
summary: "Requirements of TT-022: Download a drill-down list as CSV; Same access as the page; Cells cannot run as formulas and 5 more."
type: "spec"
status: "done"
tags: ["spec", "tt-022"]
aliases: ["TT-022"]
related: []
updated: 2026-11-03
---

# Requirements: TT-022

_EARS wording. Status: draft for gate G2. Total: 8 requirements._

### REQ-TT-022-01: Download a drill-down list as CSV
- **Statement:** WHEN a project admin downloads the CSV of a drill-down list, the system shall return a CSV file with exactly the rows of that list for the same KPI, filters, week, column and actor.
- **Type:** functional
- **Source:** scope.md; RISK-TT-022-03 control
- **Acceptance criteria:**
  - Row count equals the number on the page and the drill-down length for the same query.
  - Columns: key, title, board, column, priority, tags, due date, when (the moment that put the task in the list), and the KPI's own value where it has one (days, age).

### REQ-TT-022-02: Same access as the page
- **Statement:** IF the caller is not a project admin of the project, THEN the system shall refuse the export (404 for non-members, 403 for members who are not project admins), decided in the service.
- **Type:** security
- **Source:** CLAUDE.md (analytics is for project admins); RISK-TT-022-01 control
- **Acceptance criteria:**
  - Editor, reviewer and auditor members get 403; outsiders 404.

### REQ-TT-022-03: Cells cannot run as formulas
- **Statement:** WHEN a cell value starts with `=`, `+`, `-`, `@`, a tab or a carriage return, the system shall prefix it with `'` in the CSV.
- **Type:** security
- **Source:** scope.md E2; RISK-TT-022-02 control
- **Acceptance criteria:**
  - A task titled `=HYPERLINK("http://x")` is written as `'=HYPERLINK("http://x")`.
  - Numbers the system writes itself (counts, days) are not prefixed.

### REQ-TT-022-04: A file any spreadsheet reads correctly
- **Statement:** The system shall write CSV as UTF-8 with a byte order mark, commas, CRLF line ends, RFC 4180 quoting, a header row and ISO 8601 dates.
- **Type:** functional
- **Source:** scope.md E3
- **Acceptance criteria:**
  - Titles with commas, quotes, line breaks and accents round-trip through Python's `csv` reader unchanged.

### REQ-TT-022-05: A file name that says what it holds
- **Statement:** WHEN a CSV is downloaded, the system shall name it `<project-key>-analytics-<what>-<period>d[-<board>][-<tag>]-<YYYY-MM-DD>.csv` with only safe characters.
- **Type:** usability
- **Source:** scope.md
- **Acceptance criteria:**
  - Sent in `Content-Disposition: attachment`; characters outside `[A-Za-z0-9._-]` become `-`.

### REQ-TT-022-06: Export control on every tab
- **Statement:** WHERE an Analytics tab shows lists or tables, the page shall offer an Export control with "Download CSV" for each of them and "Print / Save as PDF".
- **Type:** usability
- **Source:** scope.md
- **Acceptance criteria:**
  - Present on every tab that exists when this slice merges; documented in CLAUDE.md so later tabs add it.
  - Keyboard reachable; "Print / Save as PDF" opens the browser print dialog.

### REQ-TT-022-07: A printed tab reads on paper
- **Statement:** WHEN a tab is printed, the page shall print the project, the tab, the filters in words and the date, hide the app's navigation and controls, and keep each chart and table row whole.
- **Type:** usability
- **Source:** TT-016 D6
- **Acceptance criteria:**
  - Under `print` media the sidebar, filter controls and buttons are not displayed; the header line is.
  - Charts are drawn without animation in print.

### REQ-TT-022-08: Exports are recorded
- **Statement:** WHEN a CSV is exported, the system shall record a security event with the actor, the project and what was exported (kind and filters), and no cell content.
- **Type:** security
- **Source:** RISK-TT-022-01 control
- **Acceptance criteria:**
  - The event appears in Security events; its payload holds ids and filter values only.
