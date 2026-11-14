---
title: "Requirements: TT-013"
summary: "Requirements of TT-013: Collapse and expand a column; A collapsed column still tells what is in it; Drop a card on a collapsed column and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-013"]
aliases: ["TT-013"]
related: []
updated: 2026-11-03
---

# Requirements: TT-013

_EARS wording. Status: draft for gate G2. Total: 5 requirements._

### REQ-TT-013-01: Collapse and expand a column
- **Statement:** WHEN a person presses a column's Collapse button, the board shall show that column as a narrow strip, and WHEN they press its Expand button, the board shall show the full column again.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - The buttons are named "Collapse <column>" and "Expand <column>" and expose `aria-expanded`.
  - The collapsed strip hides the cards and the add-task control.

### REQ-TT-013-02: A collapsed column still tells what is in it
- **Statement:** WHILE a column is collapsed, the board shall show its name, its task count (filtered / total when filtered), the done mark and the WIP-limit warning.
- **Type:** usability
- **Source:** scope.md D2; RISK-TT-013-01 control
- **Acceptance criteria:**
  - An over-limit collapsed column shows the count in the warning colour.

### REQ-TT-013-03: Drop a card on a collapsed column
- **Statement:** WHEN a card is dropped on a collapsed column, the system shall move the task to the end of that column and keep the column collapsed.
- **Type:** functional
- **Source:** scope.md D3
- **Acceptance criteria:**
  - The task's column changes on the server; the count on the strip goes up by one.

### REQ-TT-013-04: Remember per board, in this browser only
- **Statement:** WHEN a person collapses or expands a column, the board shall remember the collapsed columns of that board in this browser, restore them on the next visit, and send nothing to the server.
- **Type:** functional
- **Source:** scope.md D1
- **Acceptance criteria:**
  - After a reload the same columns are collapsed; another board is unaffected.
  - Another person (another browser) sees all columns expanded.
  - No API request is made by collapsing or expanding.
  - With storage unavailable the board still works and starts expanded.

### REQ-TT-013-05: Accessible and calm
- **Statement:** The collapse control shall be reachable and usable with the keyboard, and the change shall respect `prefers-reduced-motion`.
- **Type:** usability
- **Source:** CLAUDE.md (motion rules)
- **Acceptance criteria:**
  - Tab reaches the button; Enter or Space toggles it; focus stays on the toggled control.
  - No animation runs under reduced motion (the theme's reduce block).
