---
title: "Design: TT-056"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). ADR-0014 (\"column rules per board, no override\") records the storage and the no-override decision."
type: "spec"
status: "done"
tags: ["spec", "tt-056"]
aliases: ["TT-056"]
related: []
updated: 2026-11-07
---

# Design: TT-056

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). ADR-0014
("column rules per board, no override") records the storage and the no-override decision._

## Data (migration `0021_board_column_rules`, down_revision `0020`)
- `boards.rules` JSONB, not null, server default `'{}'`. Shape: `{rule id: {"columns": [column ids], "value": ...}}`.
  A rule that is off is absent. No backfill: every board starts with no rules (D6).
- `BoardOut.rules: dict[str, ColumnRule]` (`ColumnRule = {columns: list[int], value: Any = None}`), so the
  board, the boards list and MCP `get_board` carry them.
- `Task.refused` is a transient attribute (like `blocked`); `TaskOut.refused: dict[int, list[str]] = {}`.

## Service (`services/column_rules.py`)
One table, `RULES`, of `Rule(id, check, value=None, leaving=False)`:
- `check(m: Move) -> str | None`: the reason the rule is unmet, else None. `Move` holds the task, the target
  column, the source column id (None for a new task), the rule's value and a `Facts` bundle loaded in bulk
  (comment counts, open subtasks, blocked, parent done, column counts, per-assignee counts, the mover's role
  and user id, field labels, column names).
- `value(raw, board) -> cleaned`: the validator of the rule's value (None: the rule takes none).
- `leaving=True` only for `no_reopening`: its columns are the columns a task may not leave, read from the
  source board's rules.

```dot
digraph check {
  rankdir=LR; node [shape=box, style=rounded];
  create [label="tasks.create_task\n(after flush)"];
  move   [label="tasks.move_task"];
  view   [label="boards.board_view"];
  facts  [label="column_rules._facts\n(bulk queries)"];
  unmet  [label="column_rules.unmet\n(RULES table)"];
  create -> facts; move -> facts; view -> facts; facts -> unmet;
  unmet -> refuse [label="check(): Invalid"]; unmet -> refused [label="refusals(): task.refused"];
  refuse [label="422 / ToolError"]; refused [label="TaskOut.refused"];
}
```

Functions:
- `validate(db, board, rules) -> dict`: known ids, columns of this board (non-empty, deduped), values per rule.
- `set_rules(db, principal, board_id, rules)`: `boards.get_board(..., "administer")`, validate, store, record
  `rules_changed {"on": [...], "off": [...], "changed": [...]}` when something changed, commit, publish `board.updated`.
- `check(db, principal, task, target, source_id, verb)`: raises `Invalid("Can't move TT-031 to Done: a; b")`
  (`verb` "move"; for a new task "create ... in"). Skips when `source_id == target.id`.
- `refusals(db, principal, board, tasks)`: sets `task.refused` for every column of the board other than the
  task's own; nothing is loaded when the board has no rules.
- `drop_column(board, column_id)`: removes the column from rule columns and `allowed_from` sources; removes a rule left empty.

Values: `description` int ≥ 0 (0 = any non-blank); `dates` `due|start|both`; `tag` list of tags (empty = any);
`fields` non-empty list of field keys of the project; `allowed_from` non-empty list of columns of the board;
`per_person` int ≥ 1; `roles` non-empty list of `admin|editor|reviewer|auditor`; the others none.

## Callers
- `tasks.move_task`: after the permission checks, `column_rules.check(db, principal, task, column, task.column_id)`.
- `tasks.create_task`: after `flush`, `check(..., source_id=None)`; a refusal rolls back the request (the
  task, its number and its activity row are never committed).
- `boards.delete_column`: `drop_column` before the delete. `boards.board_view`: `refusals` after `annotate`.
- `api/boards.py`: `PUT /api/boards/{board_id}/rules` (`BoardRulesIn {rules}`) → `BoardOut`.
- `activity._sentence`: `rules_changed` reads "Turned on output; turned off roles (board)".
- MCP: nothing new; `get_board` already dumps `BoardOut` and `TaskOut`; docstrings say what `rules` and
  `refused` mean. Coverage: `("PUT", "/api/boards/{board_id}/rules")` excluded, "column rules are set by people
  in the UI only (TT-056 D4)".

## Frontend
- `lib/columnRules.ts`: the 19 rule ids with labels, value kinds and defaults (labels only; no rule logic).
  `tests/test_column_rules_ids.py` checks the ids match `RULES`.
- `features/board/ColumnRules.tsx`: `RulesEditor` (every rule: switch, columns, value) for Settings → Rules,
  and `ColumnRulesList` (the rules with a switch for this one column) for `ColumnOptions`. Each change is one
  `PUT` of the whole set.
- `Board.tsx`: passes the dragged task's `refused[column.id]` to `Lane`; `onDragEnd` refuses such a drop and
  sets a notice; move errors (the server's 422) also set it. `Lane.tsx`: `data-refused`, a red ring and a
  "Not allowed" box with the reasons while dragging. `TaskCard` `MovePicker`: refused columns are labelled
  "(not allowed)" and picking one shows the reasons instead of moving.

## Rejected alternatives
- Rules on columns (a JSONB per column): `allowed_from` and `no_reopening` relate columns; one place per board is simpler to validate and to show.
- A table of rule rows: 19 kinds with different values; JSONB validated in one function is smaller.
- Checking rules in the UI: two implementations drift (RISK-TT-056-02).
- A "move anyway" for admins: refused by D1.
- An MCP tool to change rules: refused by D4.
- Storing whether a priority was set explicitly: a new column for one rule; D7 reads the default instead.
- Checking structural relocations (column and board delete): would make a column impossible to delete.
