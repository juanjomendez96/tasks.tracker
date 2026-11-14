---
title: "Requirements: TT-031"
summary: "Requirements of TT-031: The trigger names the current board; The menu lists every board in order; Picking a board navigates to it and 3 more."
type: "spec"
status: "done"
tags: ["spec", "tt-031"]
aliases: ["TT-031"]
related: []
updated: 2026-11-04
---

# Requirements: TT-031

_EARS wording. Status: draft for gate G2. Total: 6 requirements._

### REQ-TT-031-01: The trigger names the current board
- **Statement:** WHILE a board of the project is shown, the project header shall show a board menu trigger with that board's colour dot and name; WHILE another page of the project is shown, the trigger shall read "Boards".
- **Type:** functional
- **Source:** scope.md D1, D6
- **Acceptance criteria:**
  - On `/p/<project>/b/<board>` the trigger's accessible name contains the board's name.
  - On the project's Ideas page the trigger reads "Boards".

### REQ-TT-031-02: The menu lists every board in order
- **Statement:** WHEN the trigger is activated, the board menu shall list every board of the project the person can see, in board order, each with its colour dot, and shall mark the current board as checked.
- **Type:** functional
- **Source:** scope.md In scope
- **Acceptance criteria:**
  - With boards A, B, C (in that order) the menu's board items read A, B, C.
  - Only the current board's item has `aria-checked="true"`.

### REQ-TT-031-03: Picking a board navigates to it
- **Statement:** WHEN a board is picked in the menu, the application shall navigate to `/p/<project>/b/<board>` with a new browser history entry, close the menu and show the picked board in the trigger.
- **Type:** functional
- **Source:** scope.md In scope
- **Acceptance criteria:**
  - Picking B while on A changes the URL to `/p/<project>/b/<B slug>` and the trigger shows B.
  - The browser's Back returns to A.

### REQ-TT-031-04: New board for project admins only
- **Statement:** WHERE the person is a project admin, the board menu shall offer "New board", which opens the existing New board dialog; for any other role the menu shall not offer it.
- **Type:** functional
- **Source:** scope.md In scope
- **Acceptance criteria:**
  - As a project admin, "New board" is a menu item and opens the dialog titled "New board".
  - As an editor of the project, the menu has no "New board" item.

### REQ-TT-031-05: Operable with the keyboard
- **Statement:** The board menu shall open from its focused trigger with Enter, Space or Arrow Down, move between items with the arrow keys, pick the focused item with Enter, and close with Escape, returning focus to the trigger.
- **Type:** usability
- **Source:** scope.md D4
- **Acceptance criteria:**
  - Focus the trigger, Enter, Arrow Down, Enter: the next board is shown.
  - Escape closes the open menu and the trigger has focus.

### REQ-TT-031-06: The header does not scroll sideways
- **Statement:** The project header shall fit its width without a horizontal scroll at 1280 px and at 390 px viewport width for a project with ten boards, with the Ideas, Canvas, Roadmap and Analytics tabs the person may open inside the viewport.
- **Type:** functional
- **Source:** scope.md Goal
- **Acceptance criteria:**
  - At both widths no element of the header has `scrollWidth > clientWidth`, and the Ideas, Canvas, Roadmap and Analytics links are in the viewport.
