---
title: "Scope: TT-009 Analytics board for KPIs"
summary: "Change type: feature. Ticket: TT-009. Status: drafted, awaiting G1 (maintainer)."
type: "spec"
status: "draft"
tags: ["spec", "tt-009"]
aliases: ["TT-009"]
related: []
updated: 2026-11-03
---

# Scope: TT-009 Analytics board for KPIs

_Change type: feature. Ticket: TT-009. Status: drafted, awaiting G1 (maintainer)._

## Goal
Give the people who run a project a view of how its work flows over time: how much is finished each week,
how long tasks take, where work piles up or gets stuck, what is overdue, how much of the work Claude does,
and how the ideas funnel turns into tasks. Today this can only be answered by reading the activity log by hand.

The numbers come from data the app already records. No new tracking is added.

## Problem report
N/A (feature).

## In scope
- An **Analytics** tab per project, next to its boards and Ideas. Only the project's **project admins** see it.
- Nine KPIs, each with the exact definition in `requirements.md`:
  throughput, lead time, cycle time, work in progress (WIP), blocked, overdue, created vs completed,
  Claude's share, ideas funnel.
- Filters: period (last 7, 30 or 90 days; default 30), board (all boards or one), and tag. Filters live in the
  URL so a view can be shared.
- Drill-down: clicking a number lists the tasks behind it; a task opens its normal task dialog.
- Charts drawn with Apache ECharts (only the chart types used are imported).
- Time zone: the browser's time zone; weeks start on Monday.
- Reduced motion: charts do not animate when the system asks for reduced motion.
- Access control: only project admins can call the analytics API or the `get_kpis` tool for their project.
- A new MCP tool `get_kpis(project, board?, days?)` returning the same numbers as the page.
- A new third-party component (Apache ECharts), recorded in one ADR.

## Out of scope
- Custom or user-defined KPIs.
- Exports (CSV, PDF, PNG).
- Cross-project or portfolio analytics.
- Forecasting (for example "when will this be done").
- Story points or estimates.
- External BI tools.
- Any new table, column or migration (see the note below).
- Notifications or alerts when a KPI crosses a threshold.
- Roadmap or milestone views (TT-010).
- Canvas or notes (TT-011).

Follow-ups go to Ideas, not into this change.

## Dependencies
- **TT-007** (login, users, app roles, project roles, permission checks in services). The access rule needs the
  project-admin role. This change is built after TT-007 is merged. Assumed: a service-level helper that answers
  "is this user a project admin of project X".
- Built on existing data: `activity_log`, `tasks`, `columns`, `ideas`, `task_links`.

## No new tables
This change adds no table, no column and no migration. Everything is read from `activity_log`, `tasks`,
`columns`, `boards`, `ideas` and `task_links`. If a performance test later shows that an index is needed, the
index is a separate, logged design change with its own migration (see `risk.md`, RISK-TT-009-02).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`backend/app/api`, `backend/app/services`) | A | New service `analytics.py`, new read-only endpoints, access check. |
| MCP server (`backend/app/mcp_server.py`) | A | New read-only tool `get_kpis`. |
| Frontend (`frontend/`) | A | New `features/analytics` folder, project tab, ECharts. |
| Database | A | Read-only queries. No schema change. |

All software items are IEC 62304 Class A (see `docs/samd/config.md`).

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Tasks Tracker is not a medical device. KPIs are for project planning only. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | No new data is collected. KPIs read the existing activity log, which holds only the local user's own actions. Access is limited to project admins (see RISK-TT-009-01). |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | The access rule for the new API and tool (project admins only). Analysed in `risk.md`. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Read-only. The activity log is not changed. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | yes | Apache ECharts. Recorded in an ADR (title "Use Apache ECharts for charts"). Version pinned at G3. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | A new tab and new MCP tool. Documented in the README and `docs/mcp-tools.md`. |

## Safety impact
No clinical impact. The screen answers "yes" to access control and SOUP. Both are analysed in `risk.md`.

## Open points for the maintainer at G1
1. **Deleted columns and done status.** The data does not keep a column's "counts as done" flag after the
   column is deleted. Rule proposed in `requirements.md` (REQ-TT-009-17): a move into a deleted column is
   counted in the activity and change counts and in drill-down, but it is never counted as a completion.
   The scope asks for moves into deleted columns to "still count"; this rule is the narrowest reading that
   stays true to the data. Confirm.
2. **Browser time zone and grouping.** The ticket says the page groups times. The grouping is done on the
   server, in SQL, with the time zone the browser sends (`tz`). The page does not receive raw timestamps.
   This keeps the KPIs in one place, so `get_kpis` gives the same numbers. Confirm.
