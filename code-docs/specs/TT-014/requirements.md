---
title: "Requirements: TT-014"
summary: "Requirements of TT-014: Add a column from the board; Rename a column in place; Change a column's colour, WIP limit and done flag and 4 more."
type: "spec"
status: "done"
tags: ["spec", "tt-014"]
aliases: ["TT-014"]
related: []
updated: 2026-11-03
---

# Requirements: TT-014

_EARS wording. Status: draft for gate G2. Total: 7 requirements._

### REQ-TT-014-01: Add a column from the board
- **Statement:** WHEN a project admin adds a column from the board with a name, the system shall create it at the end of that board.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - "Add column" sits after the last column, and also shows on a board with no columns.
  - An empty name is not sent.

### REQ-TT-014-02: Rename a column in place
- **Statement:** WHEN a project admin edits a column name in its header and confirms, the system shall rename the column; WHEN they cancel, nothing shall change.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - Enter or leaving the field saves; Escape cancels; an empty name is not saved.

### REQ-TT-014-03: Change a column's colour, WIP limit and done flag
- **Statement:** WHEN a project admin changes the colour, WIP limit or done flag in the column menu, the system shall save only that field.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - Each change is one PATCH of that field; the header shows the result.
  - Clearing the WIP limit removes it.

### REQ-TT-014-04: Move a column left or right
- **Statement:** WHEN a project admin chooses Move left or Move right, the system shall swap the column with its neighbour.
- **Type:** functional
- **Source:** scope.md D3
- **Acceptance criteria:**
  - Move left is unavailable on the first column, Move right on the last.

### REQ-TT-014-05: Delete a column safely
- **Statement:** WHEN a project admin deletes a column from the board, the UI shall ask for confirmation and, if the column has tasks, which column receives them, before it sends the request.
- **Type:** data integrity
- **Source:** scope.md D4; RISK-TT-014-01 control
- **Acceptance criteria:**
  - Cancelling sends nothing; the tasks end up in the chosen column; no task is deleted.

### REQ-TT-014-06: Only project admins see the controls
- **Statement:** WHILE the signed-in person is not a project admin, the board shall show no column editing controls, no Add column and no column-settings link.
- **Type:** security
- **Source:** scope.md D1; RISK-TT-014-02 control
- **Acceptance criteria:**
  - An editor sees column names as plain text and can still collapse columns (TT-013).

### REQ-TT-014-07: Everyone sees the change live
- **Statement:** WHEN a project admin changes a board's columns, other open views of that board shall show the change without a reload.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - A second browser sees a rename within a few seconds.
