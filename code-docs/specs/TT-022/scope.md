---
title: "Scope: TT-022 Analytics (f): Export CSV + PDF"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-022, slice f of TT-016. Milestone v1.0.0. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-022"]
aliases: ["TT-022"]
related: []
updated: 2026-11-03
---

# Scope: TT-022 Analytics (f): Export CSV + PDF

_Change type: feature (released as `fix:`, patch). Ticket: TT-022, slice f of TT-016. Milestone v1.0.0. Status: draft for gate G1._

## Goal
A project admin takes the Analytics numbers out of the app: every list and table as a CSV file that matches the
page exactly, and any tab as a PDF through the browser's own "print to PDF".

## Problem report
N/A (feature).

## Decisions
| # | Question | Decision |
|---|---|---|
| D6 (TT-016) | How PDFs are made | **Decided by the maintainer on 2026-11-03:** the browser's print to PDF with a print stylesheet; no server-side PDF, no new dependency. |
| E1 | Where CSV is built | Proposed: **by the API** (`GET /api/projects/{ref}/analytics/export.csv`), from the same service functions as the drill-downs, so a file can never disagree with the number on the page; TT-023 (scheduled reports) reuses the same builder on the server. To confirm at G1. |
| E2 | Formula injection | Proposed: a cell that starts with `=`, `+`, `-`, `@`, tab or carriage return is prefixed with `'`, so spreadsheets show it as text. To confirm at G1. |
| E3 | Encoding | Proposed: UTF-8 with a byte order mark (so Excel opens accents correctly), comma separator, CRLF line ends, ISO 8601 dates and times (UTC times with `Z`, plus the page's timezone in the file name), RFC 4180 quoting. To confirm at G1. |

## In scope
- CSV export of every drill-down list (each KPI, week, column, actor variant that the page can open), and of the
  tables other slices add (board comparison from TT-020, per-person table from TT-024) when they exist.
- File names: `<project-key>-analytics-<what>-<period>d[-<board>][-<tag>]-<YYYY-MM-DD>.csv`.
- An **Export** control (`ExportMenu`) reusable by every Analytics tab: "Download CSV" for the lists and tables on
  that tab, and "Print / Save as PDF" which calls `window.print()`.
- A print stylesheet: hides the app sidebar, filters bar controls, buttons and dialogs; prints the tab title, the
  project, the filters in words and the date; keeps charts and tables on the page (no breaks inside a chart or a table row);
  charts print without animation.
- Same access as the page: project admins only, decided in `services/analytics.py`.

## Out of scope
- Server-side PDF (D6), Excel (`.xlsx`) files, exporting the board or tasks outside Analytics, email.
- Scheduled exports (TT-023 uses this builder).
- Tabs that do not exist yet: their exports are added by the slice that adds the tab, using `ExportMenu` and a new
  `kind` in the export service (TT-017, TT-018, TT-019, TT-020, TT-024 add theirs as they merge; the slice merged
  last adds any missing one).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/analytics.py`, new `services/export.py`, `api/analytics.py`) | A | CSV builder and one new route. |
| Frontend (`features/analytics`) | A | `ExportMenu`, print stylesheet. |
| MCP server, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes (low) | Exports carry task titles and, once TT-024 exists, per-person numbers out of the app. Same audience as the page (project admins). |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | New route with the same admin check; CSV formula injection. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Exports are copies; an export is recorded as a security event (who, what, filters). |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | Python `csv` from the standard library. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README Analytics section. |

## Safety impact
None clinical. Risks: data leaving the app, spreadsheet formula injection, an export that disagrees with the page.
