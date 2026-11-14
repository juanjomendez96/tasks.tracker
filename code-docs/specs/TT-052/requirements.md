---
title: "Requirements: TT-052"
summary: "Requirements of TT-052: No sideways page scroll on a phone; One column at a time with a switcher; A swipe scrolls, a hold drags and 7 more."
type: "spec"
status: "done"
tags: ["spec", "tt-052"]
aliases: ["TT-052"]
related: []
updated: 2026-11-07
---

# Requirements: TT-052

_EARS wording. "On a phone" means a viewport narrower than 768px. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 10 requirements._

### REQ-TT-052-01: No sideways page scroll on a phone
- **Statement:** WHILE the app is shown on a phone, every main route (board, ideas, canvas, analytics tabs, roadmap, settings, My work, all ideas, sessions, security, users, security events) shall fit the screen's width: content wider than the screen shall scroll inside its own box (a table, a tab row, the lanes, the timeline), never the page or the page's frame.
- **Type:** functional (UI)
- **Source:** ticket "Expected outcome"; audit A9, A13
- **Acceptance criteria:**
  - On each route the document, `main` and every page frame (`h-full` container) are no wider than their box.
  - The Analytics tab row and its tables scroll inside their own box.

### REQ-TT-052-02: One column at a time with a switcher
- **Statement:** WHILE a board is shown on a phone, the system shall show one column across the width with horizontal snap scrolling, and a column switcher naming each column with its number of shown tasks; WHEN a column is chosen in the switcher, the board shall scroll to it and mark it current, and WHEN the person swipes to another column the switcher shall mark that one.
- **Type:** functional (UI)
- **Source:** ticket "Board"; audit A3; scope D2
- **Acceptance criteria:**
  - One lane is as wide as the lanes' box; the switcher lists every column with its count; picking "Done" shows the Done lane; a collapsed column keeps working.

### REQ-TT-052-03: A swipe scrolls, a hold drags
- **Statement:** WHEN a touch starts on a card and moves before 250ms, the system shall scroll and shall not start a drag; a drag on touch shall start only after the card is held for 250ms; mouse drags shall start after 6px as before.
- **Type:** functional (UI)
- **Source:** ticket "Board"; audit A4; scope D3
- **Acceptance criteria:**
  - A quick swipe left that starts on a card shows the next column and moves no card.

### REQ-TT-052-04: Move a card without dragging
- **Statement:** WHILE a board is shown on a phone, each card shall offer a "Move to column" picker; WHEN a column is picked, the system shall move the card to the bottom of that column through the same move API (recorded in the history as any move).
- **Type:** functional (UI)
- **Source:** ticket "Board"; audit A5; scope D4
- **Acceptance criteria:**
  - Picking "In Progress" on a card in "Backlog" moves it (the API reports the new column) without opening the dialog.

### REQ-TT-052-05: Full-screen task and idea dialogs
- **Statement:** WHILE the app is shown on a phone, the task and idea dialogs shall fill the visible screen (`100dvh`, no margin), stack the facts rail under the main column, and lay out the top bar so the breadcrumb and the actions never overlap.
- **Type:** functional (UI)
- **Source:** ticket "Task and idea dialogs"; audit A6, A7; scope D5
- **Acceptance criteria:**
  - The dialog box equals the viewport; the Properties rail starts below the Comments section; in the idea dialog the breadcrumb ends before Discard starts; a title edit and a comment from the phone are saved.

### REQ-TT-052-06: Compact project header with touch-size tabs
- **Statement:** WHILE a project page is shown on a phone, the header shall show the project name on one line and the project nav on one row whose links and buttons are at least 44px in both directions, each keeping its name (Ideas, Canvas, Roadmap, Analytics, Project settings, the board menu) for assistive technology.
- **Type:** functional (UI)
- **Source:** ticket "Project header and menus"; audit A1; scope D6
- **Acceptance criteria:**
  - Every nav control is at least 44×44px; the nav is one row; links are found by their names.

### REQ-TT-052-07: Filters in a sheet
- **Statement:** WHILE the board or My work is shown on a phone, the filters shall be behind one "Filters" button that shows the number of active filters and opens a sheet with the same controls; the chosen filters shall stay in the URL as on desktop.
- **Type:** functional (UI)
- **Source:** ticket "Project header and menus"; audit A2, A11; scope D7
- **Acceptance criteria:**
  - Picking "high" in the sheet filters the board, adds `priority=high` to the URL and the button reads "Filters · 1".

### REQ-TT-052-08: Readable pages on a phone
- **Statement:** WHILE the app is shown on a phone, the Ideas list shall put each idea's actions under its text, and the roadmap's task rail shall be 128px wide so the timeline gets the rest of the width and pans inside its own box.
- **Type:** functional (UI)
- **Source:** ticket "Other pages"; audit A8, A10; scope D9
- **Acceptance criteria:**
  - An idea's title spans the row's width with Discard below it; the roadmap rail is 128px and the timeline box scrolls sideways.

### REQ-TT-052-09: Touch-friendly globals
- **Statement:** WHILE the app is shown on a phone, text inputs, selects and text areas shall use at least a 16px font, the app frame shall keep clear of the device's safe-area insets, controls that appear on hover shall be visible on screens without hover, and the core flows (sign in with an authenticator code, open a board, add a task, capture an idea) shall work at phone width.
- **Type:** functional (UI)
- **Source:** ticket "Global", "Testing"; audit A12; scope D11
- **Acceptance criteria:**
  - The new-task input and the dialog's comment box compute to 16px or more; the column options button is visible without hover; signing in, adding a task and adding an idea work on the phone project.

### REQ-TT-052-10: Desktop unchanged
- **Statement:** WHILE the viewport is 768px or wider, the system shall show none of the phone-only controls (column switcher, Move to column picker, Filters button) and shall lay out the board, dialogs and header as before.
- **Type:** functional (UI)
- **Source:** maintainer's decision "Desktop must look and behave exactly as today"
- **Acceptance criteria:**
  - At 1440×900 the switcher, the Move pickers and the Filters button are absent, the filter bar is inline and the task dialog keeps its margins; the existing desktop suite passes unchanged.
