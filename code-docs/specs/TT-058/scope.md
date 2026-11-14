---
title: "Scope: TT-058 Ideas page: each idea's status at a glance, and the section redesigned around it"
summary: "Change type: UI and API improvement, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-058 (from idea #471). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see."
type: "spec"
status: "done"
tags: ["spec", "tt-058"]
aliases: ["TT-058"]
related: []
updated: 2026-11-07
---

# Scope: TT-058 Ideas page: each idea's status at a glance, and the section redesigned around it

_Change type: UI and API improvement, released as `fix:` (patch) per the maintainer's standing rule. Ticket:
TT-058 (from idea #471). Status: G1 approved by the main session on the maintainer's behalf (delegation,
2026-11-07); see log.md._

## Goal
Opening Ideas shows the state of the pipeline at once: every idea's status as a coloured badge, how many
ideas are in each status, and what happened to the ones turned into tasks. People move an idea along
(new → exploring → tasks, or discarded) from the list or a board without opening it.

## Problem report (bug found with the ticket)
- **Observed:** a list row shows the idea's problem as raw markdown: literal `**bold**`, ` - ` bullets run
  together on one line.
- **Expected:** a clean text preview, clamped to three lines.
- **Reproduce:** an idea whose problem is `**Rows:** a row\n- one\n- two`; open Ideas.

## Decisions
D1 to D4 are the maintainer's (ticket, 2026-11-07); D5 onwards are the building agent's, approved with the scope.

| # | Question | Decision |
|---|---|---|
| D1 | Default tab | **Open** (new + exploring). |
| D2 | Board view | Build it now. |
| D3 | Done | A promoted idea whose tasks are all in done columns shows **Done**: computed, never stored. |
| D4 | Statuses | Keep the four (new, exploring, promoted, discarded). |
| D5 | Counts | `GET /api/ideas/counts?project=&tag=&inventor=`: one grouped query, within `visible_clause` (an unseen project is a 404, like the list). It returns `new`, `exploring`, `promoted`, `discarded`, `open`, `all` and `done`. The tag and inventor filters move to the server (list and counts take the same ones), so a tab's count always equals its rows. |
| D6 | Progress | `IdeaOut` gains `tasks` (key, title, board, column, done) and `tasks_done`, loaded for every listed idea in one query. MCP `list_ideas` returns them too. |
| D7 | Turned into tasks | Picking it (menu, drag, phone picker) opens the existing Make tasks dialog; the status changes only when tasks are made. Cancel leaves the idea as it was. |
| D8 | Leaving Turned into tasks | Any way out (menu, drag, picker) asks first in our own dialog, saying the tasks stay. |
| D9 | Badge colours | Text is always `ink`; the badge is tinted 16% with a theme token (new `ink-soft`, exploring `claude`, turned into tasks `accent`, done `ok`, discarded `line`) over the surface, and a dot shows the colour. A unit test checks ink on every tint in all 8 presets, light and dark. |
| D10 | Preview | Markdown stripped to plain text (emphasis, headings, links, code, list markers to "•"), lines kept, clamped to three lines. Simpler than rendering markdown inside the row's button. |
| D11 | Board order | Within a column, the list's sort; no manual order (an idea has no position). |
| D12 | Inventor filter | A select next to the tag filter: anyone, or a username from the project's ideas. |

## In scope
- Status badge with a status menu (list), on board cards and in the idea dialog.
- Tabs Open · New · Exploring · Turned into tasks · Discarded · All with server counts; `tab` in the URL.
- List / Board switch (`view=board`), one column per status, drag to change, the D7 and D8 rules; phone layout
  (one column, `ColumnSwitcher`, "Move to status" picker).
- Progress line "N tasks · M done" with links to the tasks; the Done badge (D3).
- Empty states per tab and column; inventor filter; clean problem preview.
- Docs: CLAUDE.md, README, docs/data-model.md, docs/mcp-tools.md.

## Out of scope
A new status, manual ordering of ideas, saved idea views, bulk status changes, counts in the sidebar, an
MCP tool for counts (`list_ideas` covers it), rendering markdown in the preview, analytics changes, idea
WIP limits, notifications on a status change.

## Affected software items
`backend/app/services/ideas.py`, `api/ideas.py`, `schemas.py`, `mcp_server.py`; frontend
`features/ideas/*`, `features/board/ColumnSwitcher.tsx` (prop type), `lib/types.ts`, `lib/api.ts`,
`lib/queries.ts`, a new `lib/markdown.ts`.

## Regulatory impact screen
Class A (see docs/samd/config.md). No new third-party component, no storage change, no migration.
