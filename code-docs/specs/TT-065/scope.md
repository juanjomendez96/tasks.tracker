---
title: "Scope: TT-065 Home: add the later blocks, My numbers and Ideas and Claude"
summary: "Change type: new behaviour, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-065 (the later blocks of idea #472 / TT-064 D2). Status: G1 approved by the main session on the maintainer's behalf (delegation,."
type: "spec"
status: "done"
tags: ["spec", "tt-065"]
aliases: ["TT-065"]
related: []
updated: 2026-11-07
---

# Scope: TT-065 Home: add the later blocks, My numbers and Ideas and Claude

_Change type: new behaviour, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-065
(the later blocks of idea #472 / TT-064 D2). Status: G1 approved by the main session on the maintainer's
behalf (delegation, 2026-11-07); see log.md._

## Goal
Home (TT-064) gets the two blocks agreed for later: **My numbers** (how much I got done) and **Ideas and
Claude** (my open ideas, and what Claude is running for me). TT-064's decisions D1 to D16 still hold: the
layout is fixed, each person sees only their own numbers, and every number is the length of the list
behind it, built from Analytics' own functions.

## Decisions taken at G1 (by the building agent, approved with the scope)
| # | Question | Decision |
|---|---|---|
| D17 | Which weeks | This week and the 4 before it (5 weeks, Monday to Sunday on the caller's `tz`), oldest first. |
| D18 | "Finished" | Analytics' `first_done_entries` (the earliest done entry of each task) of tasks assigned to me now, in projects I can see now (archived ones included: it is my work), counted in the week of that entry. Personal tasks without an assignee are not "assigned to me" (ticket wording). |
| D19 | My lead time | Analytics' `lead_items` and `_duration` with its default period (30 days) on the same tasks; median, p85 and the sample. |
| D20 | How the numbers are computed across projects | `analytics._context` is split into the access check and `analytics.load` (no check, optional task ids), so Home loads each project where I have assigned tasks with only those tasks. Analytics stays admin-only; Home only ever loads my own tasks. |
| D21 | My ideas that became tasks | Ideas I invented with a `promoted` history row in the last 30 days (Analytics' window on `tz`), in projects I can see, status still `promoted`; each with `tasks_done` of `task_count` from `ideas.list_ideas` (TT-058 progress). |
| D22 | My open ideas | `ideas.list_ideas(status="open", inventor=me, sort="newest")`: the first 5 and the total. Each opens `/ideas?idea=<id>` (All ideas, where the dialog with Make tasks lives); "All my ideas" opens `/ideas?inventor=<me>`. |
| D23 | Claude | My open (not ended, active within 12 h) sessions without a parent, newest first, at most 5, each with its open agents; only sessions I own (`user_id`), in projects I can see or without a project. Each links to `/sessions?session=<id>`. |
| D24 | Drill-down | A number opens its list in place, under the numbers, and the open list is the URL's `numbers` parameter (`week:<monday>`, `lead`, `ideas`; TT-057), so Back closes it. |
| D25 | Desktop layout | Right column, top to bottom: My numbers, Ideas and Claude, My projects, Recent activity; To do alone on the left. To do grows without bound, so a block under it would be out of sight. Below `xl` and on a phone, one column: To do, then the right column's blocks in the same order. _Superseded by TT-066 D5 (see log.md): the side column is My projects, My numbers, Ideas and Claude, Recent activity, beside My tasks from 1100px up._ |

## In scope
- `services/home.py`: `numbers` and `ideas_and_claude` in `HomeOut`; `analytics.load`; `sessions.list_sessions(owner_only=...)`.
- MCP `get_home` returns them (same service); `docs/mcp-tools.md` row.
- UI: `features/home/MyNumbers.tsx`, `features/home/IdeasAndClaude.tsx`, layout in `Home.tsx`, SSE refresh of `home` on idea and session events.
- Tests, evidence `home-all-blocks`, `home-all-blocks-dark`, `phone-home-all-blocks`; CLAUDE.md, README.

## Out of scope
Comparing my numbers with anyone (TT-024 rule); my numbers for done tasks without an assignee; opening the
idea dialog in place on Home (it links to All ideas); ended sessions on Home; a period picker for My numbers.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/home.py`, `analytics.py`, `sessions.py`, `schemas.py`) | A | Read-only additions to an existing route. |
| MCP server | A | `get_home` returns more fields. |
| Frontend (`features/home/*`, `lib/*`) | A | Two new blocks. |
| Database | A | None (no migration). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Only reads existing data, for the person it is about. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Reads across projects: `permissions.visible_clause`, owner-only sessions. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Two new Home blocks; docs updated. |

## Safety impact
None (class A).
