---
title: "Requirements: TT-056"
summary: "Requirements of TT-056: Project admins set a board's rules; A change of rules is recorded; A deleted column drops out of the rules and 26 more."
type: "spec"
status: "done"
tags: ["spec", "tt-056"]
aliases: ["TT-056"]
related: []
updated: 2026-11-07
---

# Requirements: TT-056

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 29 requirements._

## Rules as configuration

### REQ-TT-056-01: Project admins set a board's rules
- **Statement:** WHEN a project admin sends a board's rules to `PUT /api/boards/{id}/rules`, the system shall store them on that board and return them with the board (`BoardOut.rules`), and shall refuse with 422 an unknown rule, a column of another board, an unknown custom field or role, or a value of the wrong kind; WHEN anyone else sends them, the system shall refuse (403, or 404 for a board they cannot see).
- **Type:** functional, security
- **Source:** D3, D6, D9
- **Acceptance criteria:**
  - A new board has no rules (`{}`); every rule can be stored with its columns and value and is returned as stored.
  - An editor gets 403, an outsider 404; each invalid shape gets 422 and nothing changes.

### REQ-TT-056-02: A change of rules is recorded
- **Statement:** WHEN a board's rules change, the system shall add one `rules_changed` activity row on the board naming the rules turned on, turned off and changed, publish `board.updated`, and show the row in the project activity as a sentence; sending the same rules again shall add no row.
- **Type:** functional
- **Source:** D3, D11
- **Acceptance criteria:**
  - Turning `output` on, then changing its columns, then turning it off gives three rows whose sentences name the rule.

### REQ-TT-056-03: A deleted column drops out of the rules
- **Statement:** WHEN a column is deleted, the system shall remove it from every rule of its board that names it (as a rule column or an "allowed from" source) and remove a rule left with no columns or no sources.
- **Type:** functional
- **Source:** ticket "Notes for the build"; D10
- **Acceptance criteria:**
  - After deleting Review, a rule on Review and Done keeps Done only; a rule on Review only is gone.

## The check

### REQ-TT-056-04: Every way into a column is checked, and a refusal names every unmet rule
- **Statement:** WHEN a task enters a column, by moving it on the same board or to another board (REST, MCP, the board, the phone and My work pickers) or by being created there (also through promote idea and note → task), the system shall check the rules of that column's board, and WHEN any rule is unmet shall change nothing and answer 422 with one message "Can't move <key> to <column>: <reason>; <reason>" listing every unmet rule; a reorder inside the same column and tasks already in a column (D2) shall not be checked.
- **Type:** functional
- **Source:** ticket "Expected outcome"; D2, D8
- **Acceptance criteria:**
  - Two unmet rules give one 422 naming both; the task stays in its column.
  - Moving to another board, creating into the column and promoting an idea into it are refused the same way.
  - A reorder in a column the task no longer qualifies for succeeds.

### REQ-TT-056-05: Nobody can override a rule
- **Statement:** WHILE a rule is on, the system shall refuse a move that breaks it whoever makes it (an application admin who is a project admin, a project admin, an editor or Claude), and shall offer no argument or route that skips the check.
- **Type:** functional, security
- **Source:** D1, D4
- **Acceptance criteria:**
  - The project admin and Claude (MCP, acting as an admin) get the same refusal as an editor.

## The 19 rules
Each rule below is on for some columns of a board; "the column" is one of them.

### REQ-TT-056-06: Rule 1, an output
- **Statement:** WHILE the `output` rule is on for a column, WHEN a task with an empty output is moved into it, the system shall refuse the move ("add an output"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 1
- **Acceptance criteria:**
  - Refused while the output is empty; allowed once it has one, and allowed with the rule off.

### REQ-TT-056-07: Rule 2, an assignee
- **Statement:** WHILE the `assignee` rule is on for a column, WHEN a task with no assignee is moved into it, the system shall refuse the move ("assign it to someone"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 2
- **Acceptance criteria:**
  - Refused unassigned; allowed assigned, and allowed with the rule off.

### REQ-TT-056-08: Rule 3, a description
- **Statement:** WHILE the `description` rule is on for a column, WHEN a task whose description is empty, or shorter than the rule's minimum length when one is set, is moved into it, the system shall refuse the move; WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 3
- **Acceptance criteria:**
  - Without a minimum any non-blank description passes; with a minimum of 20 a 5-character description is refused ("write a description of at least 20 characters").

### REQ-TT-056-09: Rule 4, dates
- **Statement:** WHILE the `dates` rule is on for a column with the value `due`, `start` or `both`, WHEN a task without that date (or those dates) is moved into it, the system shall refuse the move; WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 4
- **Acceptance criteria:**
  - `due` needs a due date, `start` a start date, `both` both; a task with them passes.

### REQ-TT-056-10: Rule 5, a priority other than the default
- **Statement:** WHILE the `priority` rule is on for a column, WHEN a task whose priority is the default (medium) is moved into it, the system shall refuse the move ("choose a priority other than medium"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 5; D7
- **Acceptance criteria:**
  - Medium is refused; low, high and urgent pass.

### REQ-TT-056-11: Rule 6, a tag
- **Statement:** WHILE the `tag` rule is on for a column, WHEN a task with no tag, or with none of the rule's listed tags when it lists some, is moved into it, the system shall refuse the move; WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 6
- **Acceptance criteria:**
  - Without a list any tag passes; with `bug, feature` a task tagged `chore` is refused and one tagged `bug` passes.

### REQ-TT-056-12: Rule 7, a milestone
- **Statement:** WHILE the `milestone` rule is on for a column, WHEN a task in no milestone is moved into it, the system shall refuse the move ("put it in a milestone"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 7
- **Acceptance criteria:**
  - Refused without a milestone; allowed with one.

### REQ-TT-056-13: Rule 8, custom field values
- **Statement:** WHILE the `fields` rule is on for a column, WHEN a task without a value in one of the rule's custom fields is moved into it, the system shall refuse the move naming the missing fields; a field deleted since shall be ignored; WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 8; D10
- **Acceptance criteria:**
  - Refused with "fill in Skill" until the field has a value; after the field is deleted the move passes.

### REQ-TT-056-14: Rule 9, a pull request
- **Statement:** WHILE the `pull_request` rule is on for a column, WHEN a task with no pull request is moved into it, the system shall refuse the move ("link a pull request"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 9
- **Acceptance criteria:**
  - Refused without a pull request; allowed with one.

### REQ-TT-056-15: Rule 10, a comment
- **Statement:** WHILE the `comment` rule is on for a column, WHEN a task with no comment is moved into it, the system shall refuse the move ("add a comment"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 10
- **Acceptance criteria:**
  - Refused without a comment; allowed after one is added.

### REQ-TT-056-16: Rule 11, not blocked
- **Statement:** WHILE the `not_blocked` rule is on for a column, WHEN a task that is blocked by a task outside a done column is moved into it, the system shall refuse the move ("finish the tasks that block it"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 11
- **Acceptance criteria:**
  - Refused while the blocker is open; allowed once the blocker is in a done column.

### REQ-TT-056-17: Rule 12, subtasks done
- **Statement:** WHILE the `subtasks_done` rule is on for a column, WHEN a parent task with a subtask outside a done column is moved into it, the system shall refuse the move ("close its N open subtasks"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 12
- **Acceptance criteria:**
  - Refused with one open subtask; allowed once it is done.

### REQ-TT-056-18: Rule 13, parent not done
- **Statement:** WHILE the `parent_not_done` rule is on for a column, WHEN a subtask whose parent sits in a done column is moved into it, the system shall refuse the move ("its parent is already done"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 13
- **Acceptance criteria:**
  - Refused while the parent is done; allowed while it is open.

### REQ-TT-056-19: Rule 14, allowed from
- **Statement:** WHILE the `allowed_from` rule is on for a column with a list of source columns, WHEN a task coming from a column not in the list (or a new task, which comes from nowhere) enters it, the system shall refuse the move ("it can only come from <columns>"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 14; D8
- **Acceptance criteria:**
  - Done only from Review: from Todo refused, from Review allowed, creating into Done refused.

### REQ-TT-056-20: Rule 15, no reopening
- **Statement:** WHILE the `no_reopening` rule is on for a column, WHEN a task in that column is moved to any other column (on its board or another), the system shall refuse the move ("tasks cannot leave <column>"); WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 15
- **Acceptance criteria:**
  - A task in Done cannot go back to Todo; with the rule off it can.

### REQ-TT-056-21: Rule 16, hard WIP limit
- **Statement:** WHILE the `hard_wip` rule is on for a column that has a WIP limit, WHEN a task is moved into it while it already holds as many tasks as the limit, the system shall refuse the move ("<column> is at its limit of N"); WHILE the rule is off, or the column has no limit, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 16
- **Acceptance criteria:**
  - With a limit of 1 and one task there, a second is refused; with the rule off it only warns as before.

### REQ-TT-056-22: Rule 17, per-person limit
- **Statement:** WHILE the `per_person` rule is on for a column with a limit N, WHEN a task whose assignee already has N tasks in that column is moved into it, the system shall refuse the move ("its assignee already has N tasks in <column>"); unassigned tasks have no limit; WHILE the rule is off, the move shall succeed.
- **Type:** functional
- **Source:** ticket rule 17
- **Acceptance criteria:**
  - With N = 1, a second task of the same assignee is refused; another person's task passes.

### REQ-TT-056-23: Rule 18, roles
- **Statement:** WHILE the `roles` rule is on for a column with a list of project roles, WHEN a person (or Claude, as its owner) whose role on the board is not in the list moves a task into it, the system shall refuse the move ("only <roles> can move tasks into <column>"); WHILE the rule is off, the move shall succeed.
- **Type:** functional, security
- **Source:** ticket rule 18; D12
- **Acceptance criteria:**
  - With `admin` only, the editor is refused and the project admin passes.

### REQ-TT-056-24: Rule 19, not the assignee
- **Statement:** WHILE the `not_assignee` rule is on for a column, WHEN a task's own assignee (or Claude acting as them) moves it into that column, the system shall refuse the move ("someone other than its assignee must move it"); WHILE the rule is off, the move shall succeed.
- **Type:** functional, security
- **Source:** ticket rule 19; D12
- **Acceptance criteria:**
  - The assignee is refused, Claude with the assignee's token is refused, someone else passes.

## What the viewer and Claude see

### REQ-TT-056-25: The board says which columns each task may not enter, for the viewer
- **Statement:** WHEN a person or Claude reads a board, the system shall return with each task `refused`: for each other column of the board the task may not enter now, the reasons computed by the same check as a move, for that viewer.
- **Type:** functional
- **Source:** D5
- **Acceptance criteria:**
  - With `output` on Done, a task without output lists Done with "add an output"; with `not_assignee`, the assignee sees Done refused and someone else does not.
  - Without rules every task's `refused` is empty.

### REQ-TT-056-26: Claude reads the rules and gets the reasons, and cannot change them
- **Statement:** WHEN Claude calls `get_board`, the system shall include the board's rules and each task's `refused`; WHEN `move_task` or `create_task` is refused, the system shall raise a `ToolError` with the same message; and the MCP server shall have no tool that changes rules, the rules route being listed in the coverage map with that reason.
- **Type:** functional, security
- **Source:** D4
- **Acceptance criteria:**
  - `move_task` into a ruled column fails with "Can't move ... add an output"; no tool takes a `rules` argument.

## UI

### REQ-TT-056-27: Project admins edit the rules in Settings and in the column options
- **Statement:** WHEN a project admin opens Settings → Rules, the system shall list the 19 rules of the chosen board, each with its columns (a rule is on while it has a column) and its value, saving each change at once; and the column options dialog shall show every rule with a switch for that column.
- **Type:** functional (UI)
- **Source:** D3, D13
- **Acceptance criteria:**
  - Turning "Output" on for Done in Settings stores it; the Done column dialog shows it on; turning it off there removes it.

### REQ-TT-056-28: A refused drag shows the column as not allowed and refuses the drop
- **Statement:** WHILE a card is dragged, every column in its `refused` shall show as not allowed with the reasons, and WHEN the card is dropped there the system shall not move it and shall show the reasons.
- **Type:** functional (UI)
- **Source:** D5
- **Acceptance criteria:**
  - Dragging a task without output over Done shows "Not allowed" and "add an output"; after the drop the task is still in its column.

### REQ-TT-056-29: The phone column picker refuses a move with the reason
- **Statement:** WHEN, on a phone, a card's column picker is set to a column in its `refused`, the system shall not move the card and shall show the reasons; the picker shall mark such columns as not allowed.
- **Type:** functional (UI)
- **Source:** D5; TT-052
- **Acceptance criteria:**
  - Picking Done for a task without output shows "add an output" and the card stays.
