---
title: "Scope: TT-056 Column rules: conditions a task must meet before it can move into a column"
summary: "Change type: new behaviour, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-056. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md. Slicing (G1): one."
type: "spec"
status: "done"
tags: ["spec", "tt-056"]
aliases: ["TT-056"]
related: []
updated: 2026-11-07
---

# Scope: TT-056 Column rules: conditions a task must meet before it can move into a column

_Change type: new behaviour, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-056.
Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
Slicing (G1): one PR with all 19 rules._

## Goal
Each board has a set of **column rules** that its project admins turn on and off. A rule that is on is
checked on every move into (or, for "no reopening", out of) the columns it names. A move that breaks a rule
is refused with one message naming every unmet rule. Nobody can override a rule.

## Decisions
D1 to D6 are the maintainer's (ticket, 2026-11-07); D7 onwards are the building agent's, approved with the scope.

| # | Question | Decision |
|---|---|---|
| D1 | Override | Nobody: not application admins, project admins or Claude. Turning the rule off for the board is the only way past it. |
| D2 | Existing tasks | Stay where they are, with no flag. Rules apply only to moves made after a rule is turned on. |
| D3 | Where | Per board. Project admins turn each rule on or off and choose its column(s) and value, in Settings → Rules (per board) and from the column options dialog for that column. A change is recorded in the project activity. |
| D4 | Claude | Follows the rules like a person. MCP shows a board's rules (in `get_board`) but has no tool to change or turn them off; the coverage map says so. |
| D5 | Feedback | While dragging, every column the card may not enter shows as not allowed, with the reason, and refuses the drop. The server computes the refusals per task for the viewer and puts them in the board response; the UI never re-implements a rule. The server still checks every move. |
| D6 | Scope | All 19 rules, each configurable per board, all off by default. |
| D7 | "Priority set explicitly" (rule 5) | Nothing records whether a priority was chosen; the rule asks for a priority other than the default (medium). |
| D8 | What counts as a move | A change of column: drag and drop, the phone and My work pickers, REST and MCP `move_task` (same or another board), and creating a task (also through promote idea and note → task), which enters its column from nowhere. Reordering inside a column is not a move. Deleting a column or board relocates tasks as a structural change and is not checked. |
| D9 | Storage and API | `boards.rules` JSONB, `{rule id: {"columns": [ids], "value": ...}}`; a rule that is off is absent. `PUT /api/boards/{id}/rules` replaces the set (project admins). Unknown rules, columns of another board, field keys, roles or bad values are a 422. |
| D10 | Deleted things | A deleted column drops out of every rule naming it (and of "allowed from"); a rule left without columns or sources is removed. A deleted custom field is ignored by the field rule. Rules are not copied when a board copies another's columns. |
| D11 | Activity | One `rules_changed` row on the board per change, naming the rules turned on, turned off and changed; the project activity reads it as a sentence. |
| D12 | Who moves (rules 18, 19) | The mover's role on the target board (board override included); Claude's moves count as its owner's (a token acts as its person). |
| D13 | UI defaults | Turning a rule on picks valid defaults so each click saves at once: allowed from = every other column; roles = admin and editor; per-person limit = 3; fields = every custom field (off when there are none); tags = any; dates = due date; minimum description length = none. |

## In scope
- `services/column_rules.py`: the 19 rules as one table of small predicates; validation; the move check; the
  per-task refusals for a viewer.
- `boards.rules` (migration 0021), `BoardOut.rules`, `TaskOut.refused`, `PUT /api/boards/{id}/rules`.
- The check in `tasks.create_task` and `tasks.move_task`; column deletion cleans the rules.
- MCP: rules and refusals in `get_board`, refusals as `ToolError`; coverage entry; docs/mcp-tools.md.
- UI: Settings → Rules, the column options dialog's rules, drag feedback, the phone picker, a move error line.
- ADR-0014; CLAUDE.md, README, docs/data-model.md, docs/mcp-tools.md.

## Out of scope
An override or "move anyway", a flag on tasks that broke a rule before it was turned on, rules per project
or per column type, rules on other changes than moves (editing a task in Done), refusals on My work rows
before the move (the server's message is shown), copying rules between boards, rules from MCP, notifications,
analytics on refused moves, a rule that checks the checklist of a description.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`column_rules.py`, `tasks.py`, `boards.py`, `activity.py`, `api/boards.py`, `schemas.py`, `models.py`) | A | Rules, check, refusals, route. |
| MCP server | A | Rules and refusals in `get_board`; refusals as `ToolError`. |
| Frontend (`features/board`, `features/settings`, `lib`) | A | Rules editor, drag feedback, picker. |
| Database | A | Migration 0021 (one JSONB column, default `{}`). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | A new admin-only route; rule 18 reads roles through `permissions.role_for`. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | One new activity action; the log stays append-only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Moves can be refused; docs updated. |

## Safety impact
None (class A).
