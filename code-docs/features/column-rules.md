---
title: "Column rules"
summary: "Per-board conditions a task must meet to enter a column (19 rules, all off by default, nobody can override), edited as a draft and saved once with a recorded diff."
type: "feature"
tags: ["feature", "boards", "rules"]
aliases: ["TT-056", "TT-067", "ADR-0014"]
related: ["[[features/projects-and-boards]]", "[[features/tasks]]", "[[svc-column_rules]]", "[[svc-tasks]]", "[[svc-boards]]", "[[ui-board]]", "[[ui-settings]]", "[[0014-column-rules-per-board-no-override]]"]
source: ["backend/app/services/column_rules.py", "frontend/src/lib/columnRules.ts", "frontend/src/features/board/ColumnRules.tsx", "backend/app/api/boards.py"]
updated: 2026-11-14
---

# Column rules

## What it does

![The rules editor of a board](../assets/column-rules.png)

Each board can have **column rules**: conditions a task must meet before it can move into a column, for
example an output before Done, an assignee before In Progress, or "Done only from Review". All 19 rules are
off by default. Project admins turn them on in **Settings → Rules** (tick the columns a rule applies to and
set its value) or from a column's options on the board (a switch per rule for that column).

Changes are a draft until you click **Save** (TT-067): the editor marks "Unsaved changes", **Discard** goes
back to the saved rules, and leaving the page or closing the column options asks first. Save lists every
difference in plain words ("Turn on Description (at least 20 characters) for Todo, In Progress", "Assignee:
add In Progress", "Turn off Hard limit on Review") and applies them at once, as one entry in the project's
activity; **Recent rule changes** under the editor shows the latest ones with who and when. If someone else
saves the rules while you edit, the editor says so and lets you reload.

A rule applies only to the columns it ticks, so a task can reach a later column by skipping a ruled one.
Settings → Rules says what each rule asks ("A task must have an assignee to enter Todo, In Progress"),
warns when a later column can be reached that way ("Tasks can still reach In Progress, Review and Done
without an assignee by skipping Todo"), and its **From … on** picker ticks a column and every column after
it (for the 13 rules about the task itself).

| Rule | A task entering the column needs |
|---|---|
| Output, Assignee, Milestone, Pull request, Comment | that thing |
| Description | a description, optionally of a minimum length |
| Dates | a due date, a start date, or both |
| Priority | a priority other than the default (medium) |
| Tag | a tag, or one of the listed tags |
| Custom fields | a value in each listed field |
| Not blocked | no open task blocking it |
| Subtasks done | every subtask in a done column |
| Parent not done | a parent that is not in a done column |
| Allowed from | to come from one of the listed columns (a new task comes from nowhere) |
| No reopening | (on the columns it may not leave) to stay there |
| Hard limit | room under the column's WIP limit, which then refuses instead of warning |
| Per-person limit | an assignee with fewer than N tasks in the column |
| Roles | to be moved by one of the listed project roles |
| Not the assignee | to be moved by someone other than its assignee |

Every way into a column is checked: dragging, the phone and Home's My tasks pickers, creating a task in the
column, moving it to another board, the REST API and Claude. A refused move names every unmet rule ("Can't
move TT-031 to Done: add an output; close its 2 open subtasks"). **Nobody can override a rule**, not an
application admin, a project admin or Claude: to get past one, turn it off. Tasks already in a column
stay. While you drag a card, every column it may not enter shows **Not allowed** with the reasons and
refuses the drop; on a phone, the card's column picker marks those columns. Claude sees the rules and the
refused columns in `get_board` but cannot change them.

## How it works

- **Storage.** `Board.rules` is JSONB: `{rule id: {"columns": [column ids], "value": ...}}`; a rule that is off is absent. Project admins set it with `PUT /boards/{id}/rules` ([REST](../api/rest.md)).
- **One table.** [`column_rules`](../modules/svc-column_rules.md) owns the 19 rules as one table, `RULES`, of small predicates that return the reason a move breaks them. The ids are mirrored in `frontend/src/lib/columnRules.ts` and checked by `tests/test_column_rules_ids.py`; `Rule.label` must match the editor's labels.
- **Enforcement.** `check` runs in `tasks.create_task` (after the flush) and `tasks.move_task`, so every way into a column is checked. A refusal is one `Invalid` naming every unmet rule. There is no flag, role or tool that skips a rule. A reorder inside a column and tasks already in a column are not checked; deleting a column or board relocates tasks without the check.
- **What the board shows.** `board_view` sets `Task.refused` (`{column id: [reasons]}`, for the viewer, because rules 18 and 19 depend on who moves) with the same predicates. The UI only reads it (drag: `Lane` `data-refused`; phone picker: "(not allowed)") and never re-implements a rule. The meaning line, the "From ... on" shortcut and the skip warning are wording in `lib/columnRules.ts`, not checks.
- **Editing.** Settings > Rules (`RulesEditor`) and the column options (`ColumnRulesList`) edit a draft from one hook, `useRulesDraft`: nothing is sent until Save, a refetch never resets an unsaved draft (it shows "changed elsewhere - reload"), and `RulesSaveBar` lists the changes in a confirm dialog and sends one `PUT`.
- **History.** One save is one `rules_changed` row whose `diff` (`column_rules.diff`) carries columns and values in words; `GET /boards/{id}/rules/changes` feeds "Recent rule changes". A deleted column drops out of the rules (`drop_column`).
- **Claude.** MCP reads the rules and the refusals in `get_board` and has no tool to change them.

## Source and tests

Source:

- [`backend/app/services/column_rules.py`](../../backend/app/services/column_rules.py)
- [`frontend/src/lib/columnRules.ts`](../../frontend/src/lib/columnRules.ts)
- [`frontend/src/features/board/ColumnRules.tsx`](../../frontend/src/features/board/ColumnRules.tsx)
- [`backend/app/api/boards.py`](../../backend/app/api/boards.py)

Module pages: [column_rules](../modules/svc-column_rules.md), [tasks](../modules/svc-tasks.md), [boards](../modules/svc-boards.md), [ui board](../modules/ui-board.md), [ui settings](../modules/ui-settings.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Projects and boards* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_column_rules.py`](../../backend/tests/test_column_rules.py)
- [`e2e/tests/column-rules.spec.ts`](../../e2e/tests/column-rules.spec.ts)
- [`tests/test_column_rules_ids.py`](../../tests/test_column_rules_ids.py)

Decisions: [ADR-0014](../adr/0014-column-rules-per-board-no-override.md).

See also: [projects-and-boards](projects-and-boards.md), [tasks](tasks.md).
