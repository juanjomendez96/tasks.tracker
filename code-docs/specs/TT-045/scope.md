---
title: "Scope: TT-045 Live updates check permissions once per burst, not once per event per open page"
summary: "Change type: bug fix / performance (bundled with TT-044 in one PR, released as fix:). Ticket: TT-045. Status: approved at G1 (see log.md)."
type: "spec"
status: "done"
tags: ["spec", "tt-045"]
aliases: ["TT-045"]
related: []
updated: 2026-11-07
---

# Scope: TT-045 Live updates check permissions once per burst, not once per event per open page

_Change type: bug fix / performance (bundled with TT-044 in one PR, released as `fix:`). Ticket: TT-045. Status: approved at G1 (see log.md)._

## Goal
A burst of events (Claude or a script writing hundreds of tasks) with several pages open keeps the API
responsive: each open stream drains what is queued and checks each distinct project of that batch once,
still at delivery time, so a person who lost access stops getting events at once.

## Problem report
- **Observed (TT-039, parallel e2e):** `/health` stalled 300-1,200 ms while tests seeded hundreds of
  tasks, and live updates arrived seconds late.
- **Cause:** `api/events.py` `_stream` opens a database session and runs `permissions.can_see`
  (three queries) for every event on every open stream: N events × M pages × 3 queries.
- **Expected:** per stream, one check per batch of queued events: a few queries per batch, whatever N.

## In scope
- `services/events.subscribe` yields what is queued as one batch (it waits for the first event, then
  takes the rest without waiting).
- `services/permissions.visible_projects(db, principal, project_ids)`: the projects of a batch the person
  can see right now, in a fixed number of queries (`who_can_see`'s rule); `can_see` becomes a call of it.
- `_stream` checks each batch once, in one session, and sends the visible events in order. Events
  without a project (for example `project.deleted`) still reach every signed-in stream.
- Backend tests: query count for a burst on one project; a mixed batch and a revoked member.

## Out of scope
- Caching permissions across batches or listening for membership changes (the check stays "at this
  very moment" per batch).
- Coalescing or dropping events, a bigger queue, several API processes, a message broker.
- Frontend changes (`lib/sse.ts` already invalidates queries per event).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend (`services/events.py`, `services/permissions.py`, `api/events.py`) | A | Batching and one check per batch. |
| Frontend, database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Who receives live events: the rule is unchanged, only when it is evaluated (per batch instead of per event). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | no | Live updates arrive sooner. |

## Safety impact
None.
