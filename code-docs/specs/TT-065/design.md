---
title: "Design: TT-065"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no new software item, interface or store; one existing route returns more."
type: "spec"
status: "done"
tags: ["spec", "tt-065"]
aliases: ["TT-065"]
related: []
updated: 2026-11-07
---

# Design: TT-065

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no new
software item, interface or store; one existing route returns more._

## Analytics
`_context(db, principal, ref, filters)` keeps its access check (`get_project`, `admin_or_404`) and the board
lookup, then calls the new `load(db, project, filters, board_id=None, only=None)`, which builds the `Ctx` as
before; `only` (task ids) narrows `ctx.tasks` before the activity is loaded. `load` checks nothing: only
`_context` and Home call it, and Home passes only the caller's own tasks.

## Service (`services/home.py`)
- `_my_numbers(db, principal, tz) -> HomeNumbers`:
  - my tasks: `Task.project_id, Task.id` where `assignee_id == me` and `permissions.visible_clause`, by project.
  - per project: `ctx = analytics.load(db, project, Filters(30, tz=tz), only=ids)`;
    `first_done_entries(ctx)` → by `ctx.week_of(at)` for the 5 Mondays (D17); `lead_items(ctx)` → sample.
  - lead: `analytics._duration(sample, lambda i: i.task.created_at)`.
  - ideas: `ideas.list_ideas(status="promoted", inventor=me)` ∩ ideas with a `promoted` history row at or
    after the window's start (the start `_context` computes, `analytics.window_start`).
  - `HomeDone {task: HomeTask, at}` rows, newest first, so each list links to its board.
- `_ideas_and_claude(db, principal)`: `ideas.list_ideas(status="open", inventor=me)` (newest first) → the first 5
  and the total; `sessions.list_sessions(status="open", owner_only=True)` → those without a parent, first 5,
  each with its listed agents; project slug and name looked up for those sessions.
- `sessions.list_sessions(..., owner_only=False)`: when true it adds `ClaudeSession.user_id == me` to the
  existing visibility clause.

## Schemas
`HomeDone {task: HomeTask, at}`, `HomeWeek {week, tasks}`, `HomeLead {median_days, p85_days, tasks}`,
`HomeNumbers {period, weeks, lead, ideas: list[IdeaOut]}`, `HomeSession {id, title, project_slug,
project_name, git_branch, agent_type, started_at, agents}`, `HomeIdeasClaude {ideas: list[IdeaOut],
open_ideas, sessions}`; `HomeOut` gains `numbers` and `ideas_and_claude`.

## Frontend
- `Home.tsx`: right column My numbers, Ideas and Claude, My projects, Recent activity (D25).
- `MyNumbers.tsx`: 5 week bars (height by count, the count and the week under it; each a button), then Lead time
  (median, p85, a button with the sample's size) and Ideas that became tasks (count, "k of n tasks done", a
  button). The open list is `numbers` in the URL (`useSetSearchParam`, history entry); tasks link to
  `/p/<slug>/b/<board>?task=<id>`, ideas to `/ideas?idea=<id>`.
- `IdeasAndClaude.tsx`: Ideas (rows with `IdeaNumber`, the status badge from `ideas/status.tsx`, title; "All my
  ideas" → `/ideas?inventor=<me>`; empty "You have no open ideas."); Claude (title or branch, project, branch,
  "running for 2 h 5 min"; agents indented; "Sessions" link; empty "Claude isn't running anything for you.").
- `sse.ts`: `idea` and `session` events refresh `home`.

## Rejected alternatives
- Calling `analytics._context` per project: admin-only, so editors would get no numbers.
- Counting done tasks with a new SQL query: a second way to count (RISK-TT-065-02).
- Opening the idea dialog in place on Home: it needs Make tasks and the project list there; All ideas has both.
- A flat list of sessions and agents: agents would crowd out their parent; the Sessions page nests them too.
- Ideas and Claude under To do: To do grows without bound, so the block would be out of sight.
