---
title: "Scope: TT-010 Roadmap visualization"
summary: "Change type: feature. Ticket: TT-010. Release effect: feat: (minor). Status: draft, gate G1 pending maintainer approval."
type: "spec"
status: "draft"
tags: ["spec", "tt-010"]
aliases: ["TT-010"]
related: []
updated: 2026-11-03
---

# Scope: TT-010 Roadmap visualization

_Change type: feature. Ticket: TT-010. Release effect: `feat:` (minor). Status: draft, gate G1 pending maintainer approval._

## Goal
Give each project a **Roadmap** tab, visible only to the project's admins, that shows the planned work on a
timeline by board lane, the dependencies between tasks, the milestones (for example releases), the work
with no date yet, and the open ideas waiting behind it. The plan can then be read, adjusted by dragging,
and shared through the URL. Without it, the planned order of work and what blocks what is not visible in
one place.

## Prerequisites
- **TT-007** (users and project roles, permission checks in services). The Roadmap is restricted to
  project admins, so the project-admin role must exist first. This spec assumes TT-007 provides a server-side
  check "is the current user a project admin of project P". Its exact names are not in this repository yet.
- **TT-009** (adds the Apache ECharts dependency and its ADR). TT-010 reuses that dependency. If TT-009 has
  not been built, the first ticket built writes the shared ADR.

## In scope
- **Start date** on tasks: optional `start_date`, shown next to the due date. Set through the API, MCP and the task dialog.
- **Milestones** per project: name, target date, optional description. A task belongs to at most one milestone of its project.
- **Milestone management**: REST create, read, update and delete, plus MCP `create_milestone`. Admin only.
- **Roadmap service** (`backend/app/services/roadmap.py`) and `GET /api/projects/{id}/roadmap`, with the filters `board`, `months` and `tag`.
- **MCP tool** `get_roadmap` returning the same data as the page for the same filters.
- **MCP arguments** `start_date` and `milestone` on `create_task` and `update_task`.
- **Roadmap page** (ECharts custom-series timeline):
  - board lanes, month/week/quarter zoom, a today line;
  - task bars from start (or creation date) to due date; finished tasks faded; overdue tasks flagged;
  - subtasks under their parent;
  - milestone markers across all lanes with done/total counts, flagged when late;
  - dependency arrows from `blocks` links, and a scheduling-conflict flag;
  - an unscheduled list and a "Later" list of open ideas;
  - drag a bar to move it, drag an end to change one date, drop an unscheduled task to set its due date;
  - a small Milestones section to create, rename, re-date and delete milestones;
  - zoom, board, tag and months kept in the URL.
- **Task dialog**: a **Start** property and a **Milestone** property in the Properties rail, click-to-edit.
- **History**: every change of start date, due date, milestone and milestone record is recorded through `events.record`.
- **Live updates**: changes publish SSE events, and an open roadmap refreshes.
- **Reduced motion**: no zoom or drag animation when reduced motion is set.
- **Migration**: one migration adds the `milestones` table and the nullable `tasks.milestone_id` and `tasks.start_date`. No backfill.
- **Docs** updated in the same change: `CLAUDE.md`, `docs/data-model.md`, `docs/mcp-tools.md`, `docs/architecture.md` if the roadmap is a new layer.

## Out of scope
Follow-ups listed in the ticket, and tempting extras that are not requested now:
- Effort estimates, automatic scheduling, capacity planning, critical-path calculation.
- Exports (PNG, PDF) and a public read-only share link.
- Cross-project roadmaps.
- Milestone update, delete or list through MCP (only `create_milestone` is asked for).
- Releases pulled from GitHub. A milestone may stand for a release, but it is entered by hand.
- Keyboard drag-and-drop on the chart. Keyboard users edit dates in the task dialog instead (REQ-33).
- Per-user roadmap layouts or saved roadmap views (the URL is the only saved state).
- Ideas beyond the open ones (`new`, `exploring`), and discarded or promoted ideas.

## Open questions for G1 (maintainer to answer)
1. **Claude's actor.** Does a `create_milestone` or `update_task` call made through MCP count as a project admin? Today the MCP token has no user identity. Proposal: MCP calls act as the project's owner account, which TT-007 must define. If TT-007 cannot provide this, `create_milestone` is refused for MCP.
2. **Conflict definition.** Proposal: a conflict exists when the blocker's due date is later than the blocked task's effective start date (start date, or creation date when there is none). The ticket says "a blocker scheduled after the task it blocks" without a date rule.
3. **Overdue drawing.** Proposal: the bar keeps its start-to-due range, and a warning-coloured segment runs from the due date to the today line. The ticket says "drawn past the today line", which can mean this or another reading.
4. **Subtask lane.** Proposal: a subtask is drawn in its own board's lane, placed directly under its parent when the parent is in the same lane.
5. **Start without due.** Proposal: a start date may be set on a task without a due date. Such a task stays unscheduled (no bar).
6. **Bar move as one request.** Dragging a whole bar changes two fields. Proposal: one `PATCH` carrying both `start_date` and `due_date`, recorded as one history entry. This differs from the "one PATCH of just that field" rule in `CLAUDE.md`; it is the only exception and is needed to avoid a short-lived invalid state.
7. **MCP `tag` argument.** The ticket gives the REST endpoint a `tag` filter but `get_roadmap` only `project, board, months`. Proposal: `get_roadmap` also takes `tag`, so the parity rule (REQ-24) holds for every filter.
8. **Time zone.** Proposal: "today" and the creation date of a task are taken as UTC dates, from one clock setting on the server.
9. **Performance thresholds.** Proposal: the roadmap API answers within 500 ms with 500 tasks, and the page renders within 2 s with 500 tasks on screen.

## Decisions taken for the build (decided, pending maintainer confirmation)
The build ran overnight without the maintainer, so each open question above was decided by the simplest option
consistent with the ticket. All of them are open to change at G1.
1. **Claude's actor: decided.** TT-007 gave every MCP call an identity (the user who owns the personal token). `get_roadmap`, `create_milestone` and the `milestone` argument follow exactly the same rule as REST for that user: project admin of the project. There is no separate fail-closed path any more.
2. **Conflict: decided** as proposed: the blocker's due date is later than the blocked task's effective start.
3. **Overdue drawing: decided** as proposed: the bar keeps start to due, plus a warning segment from the due date to the today line.
4. **Subtask lane: decided** as proposed: own board's lane, directly under the parent when both are in the same lane.
5. **Start without due: decided** as proposed: allowed, the task stays in the unscheduled list.
6. **Bar move: decided** as proposed: one `PATCH` with both dates, one history entry.
7. **MCP `tag`: decided** yes, `get_roadmap` takes `tag`.
8. **Time zone: decided** UTC for today and the creation date, from `services/clock.py`.
9. **Thresholds: decided** as proposed (API under 500 ms and page under 2 s with 500 tasks).

Smaller decisions the requirements left open:
- **Which tasks get a bar:** every task with a due date that overlaps the `months` window, open or done (done ones are faded, REQ-12). Tasks entirely outside the window get no row. Links and counts for tasks outside the window are not returned (REQ-14).
- **Start after creation of an overdue task:** the bar start is the smaller of the effective start and the due date, so a task created after its due date is a one-day bar instead of a negative one.
- **Milestone on `create_task`:** setting a milestone, on create or update, needs the project admin rule (REQ-08) even though start dates only need the editor rule.
- **Clearing through MCP:** `start_date=""` and `milestone=""` clear the value, because an omitted argument means "leave unchanged".
- **Default window:** 6 months, from the first day of last month; `months` accepts 1 to 24.
- **Drag interaction:** see design.md, "Spike result".

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. A wrong date on the screen could mislead a planning decision (RISK-07). |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Only the user's own task text and dates. No new personal data fields. Milestone names are free text, like task titles. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Admin-only access to the roadmap, milestones and the MCP tools (RISK-01, RISK-02). Analysed in risk.md. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | ActivityLog is not a GxP record (see config.md). History entries are still written, as for every task change. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | yes | Apache ECharts, shared with TT-009. Version fixed in the ADR and in `frontend/package.json`. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New tab, new task dialog properties, new MCP arguments. Docs updated. |

## Safety impact
Not a medical device, IEC 62304 Class A for every software item. No clinical output, alarm, threshold or unit is
affected. The only harm is a misleading plan on screen (a wrong bar or a missed conflict), which is analysed in
RISK-07 and controlled by the date rules in REQ-02, REQ-10 and REQ-15.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`backend/app/api`, `backend/app/services`) | A | New `roadmap.py` service, milestone service, start date and milestone rules in `tasks.py`, new routes. |
| MCP server (`backend/app/mcp_server.py`) | A | New `get_roadmap` and `create_milestone` tools; `start_date` and `milestone` arguments on two tools. |
| Frontend (`frontend/`) | A | Roadmap page and ECharts timeline; task dialog properties; `echarts` dependency. |
| Database (PostgreSQL, Alembic) | A | New `milestones` table; nullable `tasks.milestone_id` and `tasks.start_date`. |
