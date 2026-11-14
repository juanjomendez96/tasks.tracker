---
title: "Scope: TT-047 Ideas: record and show who came up with an idea (inventor)"
summary: "Change type: new behaviour, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-047. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-047"]
aliases: ["TT-047"]
related: []
updated: 2026-11-07
---

# Scope: TT-047 Ideas: record and show who came up with an idea (inventor)

_Change type: new behaviour, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-047.
Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Goal
Every idea can name its **inventor**: the person who came up with it. It defaults to whoever creates the
idea, is shown in the idea dialog's right rail and on the Ideas list, and can be changed or cleared later.
Each change is recorded in the activity log.

## Decisions (the ticket's open points; delegated to the main session, which chose these defaults)
| # | Question | Decision |
|---|---|---|
| D1 | Who can be the inventor | Anyone with an enabled account who can see the idea's project now: its members, any role; on a personal project only its owner. The rule is `permissions.readers()`, next to `writers()`. Application auditors without a membership are not offered (they observe every project; listing them would show their names in every project). One `Invalid` message for every refusal. |
| D2 | The inventor loses access later | The idea keeps the inventor; the API says `inventor_access: false` and the UI shows "no access" (as the TT-041 assignee). |
| D3 | Who can change it | Whoever may edit the idea today (editors and admins of the project). |
| D4 | Default | The creator: the principal's user, on REST, MCP and canvas note → idea (every principal has a user). Sending `inventor_id: null` on create leaves it empty. |
| D5 | Backfill | Existing ideas get the acting user of their `created` activity row when it names one; otherwise empty. Hand-written migration `0019_idea_inventor`, rehearsed on a restored copy of the dev DB with a `pg_dump` first. |
| D6 | Filter on `list_ideas` | None (YAGNI). |
| D7 | MCP | `add_idea` and `update_idea` take `inventor` (a username, `"me"` or `""`); the idea output includes it. |
| D8 | Candidate list | `GET /api/ideas/{idea_id}/inventors` (anyone who can read the idea), the picker's options; no MCP tool, as `GET /boards/{id}/assignees` (Claude names a username and the server checks). |
| D9 | History wording | Activity action `inventor_changed` with payload `{"inventor": <username or null>}`; the project activity reads it as "Inventor changed (idea)". |

## In scope
- `ideas.inventor_id` (migration 0019 with backfill), `Idea.inventor_user`, `IdeaOut.inventor_id | inventor | inventor_access`.
- `permissions.readers()`, `ideas.py` default, check, history, access flag; candidates endpoint.
- MCP `add_idea` / `update_idea` `inventor`; docs/mcp-tools.md.
- UI: the dialog's `Inventor` `PickBadge`, the inventor on each Ideas list row.
- Docs: CLAUDE.md (Ideas line), docs/data-model.md, docs/mcp-tools.md.

## Out of scope
An inventor filter or sort on the Ideas list or `list_ideas`, several inventors, picking the inventor in
the New idea dialog (it asks only title and project), carrying the inventor onto promoted tasks, an
idea history view in the dialog (ideas have none today; the project activity shows the rows), inventor
analytics or rankings, notifications.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`permissions.py`, `ideas.py`, `api/ideas.py`, `schemas.py`, `models.py`) | A | Inventor rule, default, history, access flag, candidates. |
| MCP server | A | `inventor` on `add_idea` / `update_idea`. |
| Frontend (`features/ideas`, `lib/types.ts`, `lib/api.ts`, `lib/queries.ts`) | A | Picker and list display. |
| Database | A | Migration 0019 (one nullable column, backfill from the activity log). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | An idea now names a person; the name is shown only to people who can see the project. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | A new rule for who may be named (`readers()`), one refusal message. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | The activity log gains `inventor_changed`; it stays append-only and the backfill only reads it. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New property in the dialog and on the list; docs updated. |

## Safety impact
None (class A).
