---
title: "Requirements: TT-067"
summary: "Requirements of TT-067: Rule edits are a draft until Save; Rules changed elsewhere; Leaving with unsaved changes asks first and 8 more."
type: "spec"
status: "done"
tags: ["spec", "tt-067"]
aliases: ["TT-067"]
related: []
updated: 2026-11-07
---

# Requirements: TT-067

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07).
Total: 11 requirements. REQ-TT-067-01 replaces "saving each change at once" in REQ-TT-056-27, and
REQ-TT-067-05 the wording of the sentence in REQ-TT-056-02._

## Draft and Save

### REQ-TT-067-01: Rule edits are a draft until Save
- **Statement:** WHILE a project admin edits a board's rules in Settings → Rules or in the column options, the UI shall keep every change in a local draft held by one shared hook, send nothing until Save, mark the draft "Unsaved changes" and offer Discard (back to the saved rules), and a refetch of the board shall never change a draft that has unsaved changes.
- **Type:** functional (UI)
- **Source:** ticket "Editing: draft, then Save"; scope D1; problem report (1)
- **Acceptance criteria:**
  - Quick ticks with the board reads delayed, then Save: the server holds exactly the ticked columns, and no `PUT` was sent before Save.
  - Discard brings back the saved rules and removes the mark.

### REQ-TT-067-02: Rules changed elsewhere
- **Statement:** WHILE a draft has unsaved changes, WHEN the board's saved rules change elsewhere, the UI shall keep the draft and show "Rules were changed elsewhere — reload", and WHEN Reload is clicked shall replace the draft with the saved rules.
- **Type:** functional (UI)
- **Source:** ticket; scope D2
- **Acceptance criteria:**
  - A `PUT` from the API while a draft is open shows the notice; the draft's ticks stay until Reload.

### REQ-TT-067-03: Leaving with unsaved changes asks first
- **Statement:** WHILE a draft has unsaved changes, WHEN the admin follows an in-app link, picks another board in Settings or closes the column options dialog, the UI shall ask "Leave without saving?" and stay unless they confirm; WHEN they reload or close the tab, the browser shall ask (`beforeunload`).
- **Type:** functional (UI)
- **Source:** ticket; scope D3
- **Acceptance criteria:**
  - A sidebar link with a draft asks; Stay keeps the page and the draft; Leave goes. Closing the column options with a draft asks.

### REQ-TT-067-04: Save shows every difference and sends one PUT
- **Statement:** WHEN the admin clicks Save, the UI shall open a dialog listing every difference from the saved rules in plain words (rules turned on with value and columns, columns added and removed, values changed, rules turned off with their columns), and WHEN they confirm shall send one `PUT` of the whole set and show "Rules saved".
- **Type:** functional (UI)
- **Source:** ticket "Summary before saving", "After saving"; scope D4
- **Acceptance criteria:**
  - With Description (20) turned on for Todo and In Progress, Assignee given In Progress and Hard limit turned off, the dialog shows those three lines; Confirm sends one `PUT` and shows "Rules saved"; Cancel sends nothing.

### REQ-TT-067-05: One row with the full diff
- **Statement:** WHEN a board's rules are saved with several differences, the system shall add one `rules_changed` row whose payload lists the rules turned on (with their columns and value), turned off (with their columns) and changed (columns added and removed, value before and after), with column names as they were, and the project activity sentence shall say all of it.
- **Type:** functional
- **Source:** ticket; scope D5
- **Acceptance criteria:**
  - One `PUT` turning on Description (20) for Todo and In Progress, adding In Progress to Assignee, changing Per-person limit from 3 to 2 and turning off Hard limit on Review gives one row reading "Turned on Description (at least 20 characters) for Todo, In Progress; Assignee: added In Progress; Per-person limit: 2 per person instead of 3 per person; turned off Hard limit on Review (board)".

### REQ-TT-067-06: Recent rule changes
- **Statement:** WHEN a person who may read a board asks for its rule changes, the system shall return its latest `rules_changed` rows (5 by default, at most 20), newest first, with who, when and the sentence, and Settings → Rules shall show them as "Recent rule changes" under the editor, refreshed after a save; WHEN the board cannot be seen the system shall answer 404.
- **Type:** functional, security
- **Source:** ticket "History"; scope D6
- **Acceptance criteria:**
  - Three saves give three rows, newest first, with the actor's name; `limit=2` gives two; an outsider gets 404; the list shows the new row after Save.

## Clearer meaning

### REQ-TT-067-07: Each rule says what it means
- **Statement:** WHILE a rule is on in Settings → Rules, the UI shall show one sentence saying what it asks, with its value and its columns, e.g. "A task must have an assignee to enter Todo, In Progress".
- **Type:** functional (UI)
- **Source:** ticket "Clearer meaning"
- **Acceptance criteria:**
  - Assignee on Todo and In Progress shows that sentence; Description with 20 says "a description of at least 20 characters".

### REQ-TT-067-08: "This column and every column after it"
- **Statement:** WHEN the admin picks a column in a rule's "From … on" shortcut, the UI shall tick that column and every column after it in the draft, keeping the columns already ticked; the shortcut shall be offered for the 13 rules about the task itself.
- **Type:** functional (UI)
- **Source:** ticket; scope D7, D8
- **Acceptance criteria:**
  - "From Todo on" for Assignee ticks Todo, In Progress, Review and Done; Backlog stays unticked. Hard limit has no shortcut.

### REQ-TT-067-09: A rule that can be skipped is pointed out
- **Statement:** WHILE one of the 13 rules about the task covers a column but not a later one, the UI shall warn "Tasks can still reach <later columns> <without ...> by skipping <covered columns>".
- **Type:** functional (UI)
- **Source:** ticket; problem report (2); scope D7, D9
- **Acceptance criteria:**
  - Assignee on Todo only warns "Tasks can still reach In Progress, Review and Done without an assignee by skipping Todo"; after "From Todo on" the warning is gone.

## Enforcement end to end

### REQ-TT-067-10: Every server path into a ruled column refuses
- **Statement:** WHILE "assignee" is on for Todo, In Progress, Review and Done, WHEN an unassigned task enters one of them by a REST move, a move from another board, a REST create, a promoted idea (REST and MCP), MCP `move_task` (same or another board), MCP `create_task` or a canvas note made into a task (REST and MCP), the system shall refuse it with "assign it to someone" and leave everything unchanged.
- **Type:** functional, security
- **Source:** ticket "Check the enforcement end to end"
- **Acceptance criteria:**
  - Each path gives 422 or a `ToolError` naming the reason; the task stays where it was and no task is created.

### REQ-TT-067-11: Every UI path into a ruled column refuses
- **Statement:** WHILE a column has a rule a task does not meet ("assignee" from Todo on, as in the evidence; on Home, which lists only assigned tasks, a description of at least 20 characters), WHEN a person drags the card into it, picks it in the phone column picker or in Home's column picker, the UI shall mark the column not allowed, not move the task and show the reason.
- **Type:** functional (UI)
- **Source:** ticket "Check the enforcement end to end"
- **Acceptance criteria:**
  - Drag and phone picker show "assign it to someone", Home's picker "write a description of at least 20 characters"; the task stays in Backlog.
