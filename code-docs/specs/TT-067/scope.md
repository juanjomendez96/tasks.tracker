---
title: "Scope: TT-067 Column rules: edits get lost, and rules are easy to bypass; add an explicit Save with a summary of the."
summary: "Change type: bug fix and UI change, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-067, a follow-up to TT-056. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07);."
type: "spec"
status: "done"
tags: ["spec", "tt-067"]
aliases: ["TT-067"]
related: []
updated: 2026-11-07
---

# Scope: TT-067 Column rules: edits get lost, and rules are easy to bypass; add an explicit Save with a summary of the changes

_Change type: bug fix and UI change, released as `fix:` (patch) per the maintainer's standing rule. Ticket:
TT-067, a follow-up to TT-056. Status: G1 approved by the main session on the maintainer's behalf
(delegation, 2026-11-07); see log.md._

## Problem report
- **Observed (1, edits lost):** `useRules` in `features/board/ColumnRules.tsx` sends a `PUT` on every click and
  resets its local copy whenever `board.rules` changes. On board 236 the log shows `description` turned on, off,
  on, off, on, off in 20 s (2026-11-07 18:07:44 to 18:08:04), ending off while the maintainer was turning it on.
- **Observed (2, bypass):** "assignee" on Todo only; an unassigned task went from Backlog straight to In Progress,
  which no rule covers. The server check itself is right for the ticked columns.
- **Expected:** edits are a local draft until Save; Save shows every difference in plain words and sends one
  `PUT`, recorded as one row with the full diff; the editor says what each rule means, offers "and every column
  after it", and warns when a column after a ruled one can be reached by skipping it.
- **How to reproduce (1):** tick a rule's columns quickly in Settings → Rules while the board refetches after
  each `PUT` (the e2e test delays the board reads to make the race certain).

## Goal
Rule edits keep exactly what was clicked, are reviewed before they apply, and the editor makes a skipped column
visible; every way into a ruled column is proven to be refused.

## Decisions (by the building agent, approved with the scope)
| # | Question | Decision |
|---|---|---|
| D1 | One hook | `useRulesDraft(board)` holds `saved` (what the server last said) and `draft`; dirty = they differ (arrays compared as sets). Settings → Rules and the column options both use it, with one `RulesSaveBar` (Unsaved changes, Discard, Save). |
| D2 | Refetch while dirty | Never touches the draft; if the server's rules differ from `saved`, the bar says "Rules were changed elsewhere — reload" with a Reload button (drops the draft). While clean, the draft follows the server. |
| D3 | Leaving | A confirm dialog ("Leave without saving?") on: a click on an in-app link, the Settings board picker, closing the column options dialog; the browser's own prompt on reload or closing the tab (`beforeunload`). Back/Forward cannot be stopped under `BrowserRouter` (no data router) and is not covered. |
| D4 | Wording | The rule labels stay as they are (Output, Assignee, Description, ..., Hard limit): existing tests and the column options use them. Summary lines: "Turn on **Label** (value) for **A, B**", "**Label**: add **C**", "**Label**: remove **D**", "**Label**: <new value> instead of <old value>", "Turn off **Label** on **E**". |
| D5 | Full diff on the server | `rules_changed` keeps `on`/`off`/`changed` (rule ids) and adds `diff`: per rule, the column names turned on or off, added or removed, and the value in words before and after, as of the change. The sentence is built from `diff`; rows written before keep their old sentence. |
| D6 | History | `GET /api/boards/{id}/rules/changes?limit=5` (read only, anyone who may read the board, newest first, at most 20), shown as "Recent rule changes" under Settings → Rules. MCP: covered by `get_project_activity`, which already returns the same rows. |
| D7 | Which rules get the shortcut and the skip warning | The 13 rules about the task itself (Output to Parent not done). The other six (Allowed from, No reopening, Hard limit, Per-person limit, Roles, Not the assignee) are about one column or who moves; skipping a column is not a bypass of them. |
| D8 | Shortcut | Per such rule a "From … on" select ("this column and every column after it"), which ticks that column and every later one, keeping the others; the per-column ticks stay. |
| D9 | Skip warning | For each such rule with a covered column followed by an uncovered later column: "Tasks can still reach <uncovered later columns> <without ...> by skipping <covered columns before them>". Shown in Settings → Rules. |

## In scope
`features/board/ColumnRules.tsx` (hook, save bar, summary dialog, history, meaning line, shortcut, warning),
`lib/columnRules.ts` (sentences, diff), `ColumnOptions.tsx` and Settings → Rules wiring; `column_rules.py`
(labels, full diff, sentence), the history route; backend and e2e tests for every way into a ruled column;
CLAUDE.md, README.

## Out of scope
Renaming the rules; a stored rule meaning "this column and every later one" (the shortcut only ticks columns);
blocking Back/Forward; history in the column options dialog; an MCP tool for rules or their history; changing
the server check (it is correct).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/board/ColumnRules.tsx`, `lib/columnRules.ts`, `ColumnOptions.tsx`, Settings) | A | Draft and Save, summary, history, meaning, shortcut, warning. |
| Backend API (`services/column_rules.py`, `services/activity.py`, `api/boards.py`) | A | Full diff in `rules_changed`, its sentence, one read-only route. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | The history shows usernames already in the project activity. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | One read-only route, checked like the project activity (board read). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | yes | `rules_changed` rows carry the full diff; the log stays append-only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Rules apply on Save; README and CLAUDE.md updated. |

## Safety impact
None (class A).
