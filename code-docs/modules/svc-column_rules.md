---
title: "services/column_rules.py"
summary: "Column rules (TT-056, ADR-0014)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-column_rules", "column_rules service"]
related: ["[[features/column-rules]]", "[[0014-column-rules-per-board-no-override]]", "[[svc-errors]]", "[[svc-events]]", "[[svc-fields]]", "[[svc-links]]"]
source: ["backend/app/services/column_rules.py"]
updated: 2026-11-14
---

# services/column_rules.py

[Source](../../backend/app/services/column_rules.py) · 531 lines

## Responsibility

Column rules (TT-056, ADR-0014): conditions a task must meet before it can move into a column.

A board stores its rules as `{rule id: {"columns": [column ids], "value": ...}}`; a rule that is off is
absent. The 19 rules are one table, `RULES`, of small predicates that return the reason a move breaks
them. `check` refuses such a move with every reason at once, and `refusals` tells each task of a board
which columns it may not enter, for the person looking. Nobody can override a rule (D1): the only way
past one is to turn it off.

## Key functions

| Name | What it does |
|---|---|
| `class Facts` | Loaded in bulk for a set of tasks and the board they may enter. |
| `class Move` |  |
| `class Scope` | What a rule's value may name: the board's columns and the project's custom fields. |
| `class Rule` |  |
| `unmet` | Every reason the move of `task` from `source_id` into `target` breaks a rule that is on. |
| `validate` | The rules to store; unknown rules, columns, fields, roles or bad values are an error. |
| `set_rules` | Replace a board's rules (project admins). A real change is one `rules_changed` row. |
| `drop_column` | The rules without a deleted column; a rule left with no columns or sources is removed. |
| `diff` | What a save changed, rule by rule in words: turned on (columns, value), changed (columns added and removed, value before and after), turned |
| `changed_sentence` | "Turned on Output for Done; Assignee: added In Progress; turned off Roles on Done", for the project activity. Rows from before TT-067 have n |
| `check` | Refuse the move of `task` into `target` (from `source_id`; None for a new task) when it breaks a rule that is on: one `Invalid` naming every |
| `refusals` | Set `refused` on each task of the board: the other columns it may not enter, and why, for this person (D5). The same predicates as `check`, |

## Events and history

Publishes `board.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`, `role_for`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/boards.py`
- services: [activity](svc-activity.md), [boards](svc-boards.md), [my_work](svc-my_work.md), [tasks](svc-tasks.md)

## Uses

[errors](svc-errors.md), [events](svc-events.md), [fields](svc-fields.md), [links](svc-links.md), [permissions](svc-permissions.md), [principal](svc-principal.md)

## Tests

- [`backend/tests/test_column_rules.py`](../../backend/tests/test_column_rules.py)

## See also

- Feature guide: [column-rules](../features/column-rules.md)
- [ADR-0014](../adr/0014-column-rules-per-board-no-override.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
