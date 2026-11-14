---
title: "Design: TT-067"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No new ADR: ADR-0014 (rules per board, no override) stands; storage, check and roles are unchanged. One read-only route."
type: "spec"
status: "done"
tags: ["spec", "tt-067"]
aliases: ["TT-067"]
related: []
updated: 2026-11-07
---

# Design: TT-067

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No new ADR:
ADR-0014 (rules per board, no override) stands; storage, check and roles are unchanged. One read-only route._

## Root cause of the flip (problem report 1)
`useRules` kept `rules` in state, reset it from `board.rules` on every refetch
(`useEffect(() => setRules(board.rules), [board.rules])`) and sent each click as a `PUT` of the whole set built
from that state. Click 1 sends A; its SSE refetch can return the set saved before A (or the next refetch lands
after click 2 but carries only A), the effect writes it over the local copy, and click 3 toggles from that
stale copy. Each step is a full replace, so a stale copy turns earlier clicks back.

```dot
digraph flip {
  rankdir=LR; node [shape=box, style=rounded];
  click1 [label="click 1\nPUT {A}"]; sse [label="SSE board.updated\nrefetch (old set)"];
  reset [label="useEffect: setRules(old)"]; click2 [label="click 2 from old\nPUT {old + B}"];
  click1 -> sse -> reset -> click2 [label="A lost"];
}
```

## Frontend
- `lib/columnRules.ts` (wording only, no rule logic):
  - `TASK_RULES`: the 13 rule ids about the task (scope D7); `RuleInfo.need` ("have an assignee") and
    `RuleInfo.without` ("without an assignee") for them.
  - `valueText(rule, value, names, fieldLabels)`: "at least 20 characters", "a due date", "bug, feature",
    "from Todo, Review", "3 per person", "admins, editors"; null when the rule has no value.
  - `meaning(rule, conf, names, fieldLabels)`: the sentence of REQ-TT-067-07.
  - `skipWarning(rule, conf, lanes)`: the warning of REQ-TT-067-09, or null.
  - `fromOn(rules, rule, columnIndex, lanes)`: the shortcut (REQ-TT-067-08).
  - `sameRules(a, b)`: equality with arrays compared as sets (the server reorders roles).
  - `diffLines(saved, draft, names, fieldLabels)`: the summary lines (REQ-TT-067-04), in table order.
- `features/board/ColumnRules.tsx`:
  - `useRulesDraft(board)`: `{saved, draft, setDraft, dirty, stale, discard, reload, save}`. `saved` is what this
    page last loaded or saved; a change of `board.rules` replaces `saved` and `draft` only while clean, else sets
    `stale` when it differs from `saved`. `save` is one `PUT` (`useInvalidating`, also `rule-changes`); its answer
    becomes `saved` and `draft`, so the refetch that follows matches and nothing is reported.
  - `RulesSaveBar({draft, lanes, fields})`: "Unsaved changes", Discard, Save → `Dialog` "Save rule changes?"
    with `diffLines` as a list, Cancel / Save rules; "Rules saved" (`role="status"`) after; the stale notice
    with Reload; `useLeaveGuard(dirty)`.
  - `useLeaveGuard(dirty)`: `beforeunload` while dirty; a capture-phase click listener on `document` for
    same-origin `a[href]` without modifier keys or `target`, which stops the click and asks; returns
    `{guard(fn), dialog}` so a caller can route its own action (board picker, dialog close) through the same
    "Leave without saving?" `ConfirmDialog` (Stay / Leave).
  - `RulesEditor({draft, lanes, fields})` and `ColumnRulesList({draft, column, lanes, fields})` edit
    `draft.draft` only; the editor adds per rule the meaning, the shortcut select and the warning.
  - `RuleHistory({board})`: `GET /boards/{id}/rules/changes`, "Recent rule changes", rows "<sentence> — <who>,
    <when>".
- Settings → Rules: `Rules` holds `useRulesDraft(view.board)` (remounted per board, `key`), routes the board
  picker through `guard`, renders editor, bar and history. `ColumnOptions`: holds the hook, renders the list and
  the bar; its close goes through `guard`.

## Backend
- `column_rules.Rule` gains `label` (the editor's label; `tests/test_column_rules_ids.py` now checks the labels
  too).
- `_value_text(rule_id, value, names, labels)`: the same words as `valueText`.
- `diff(old, new, names, labels) -> list[dict]` in table order: `{"rule", "on": true, "columns", "value"}`,
  `{"rule", "off": true, "columns"}`, `{"rule", "added", "removed", "value": [before, after]?}`.
  `set_rules` stores it as `payload["diff"]` next to `on`/`off`/`changed`.
- `changed_sentence(payload)`: built from `diff` when present ("Turned on Description (at least 20 characters)
  for Todo, In Progress; Assignee: added In Progress; Per-person limit: 2 per person instead of 3 per person;
  turned off Hard limit on Review"), else the TT-056 sentence.
- `activity.list_rule_changes(db, principal, board_id, limit=5)`: board read (`permissions.authorize(...,
  "read", board_id=...)`, 404 when it cannot be seen), `rules_changed` rows of that board, newest first, as
  `ProjectActivityOut`. Route `GET /api/boards/{board_id}/rules/changes?limit=` (1 to 20). Coverage:
  `get_project_activity`.

## Enforcement
Read of every writer of `Task.column_id`: `tasks.create_task` and `tasks.move_task` (both call `check`), and
`boards._relocate_tasks` (column/board delete, unchecked by design, ADR-0014). `ideas.promote_idea` and
`canvas.note_to_task` call `tasks.create_task`; MCP `move_task`/`create_task`/`promote_idea`/`note_to_task`
call the services; Home and the phone picker call `POST /tasks/{id}/move`. No path is expected to be broken;
the tests prove it (REQ-TT-067-10, -11).

## Rejected alternatives
- Debouncing the `PUT`s: still saves half-made edits and many rows.
- Ignoring refetches during a pending mutation: still applies each click at once with no review.
- Storing the summary text written by the browser: the server must record what it stored itself.
- A "this column and every later one" flag stored on the rule: changes the stored shape and the check (ADR-0014);
  ticking columns does the same.
- `useBlocker` for leaving: needs a data router; the app uses `BrowserRouter`.
- Reusing `GET /projects/{id}/activity` for the history: its last 100 rows of everything may hold none of the
  board's rule changes.
