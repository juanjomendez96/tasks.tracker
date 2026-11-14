---
title: "Requirements: TT-054"
summary: "Requirements of TT-054: A top bar instead of the rail; The menu opens the sidebar over the page; Desktop unchanged."
type: "spec"
status: "done"
tags: ["spec", "tt-054"]
aliases: ["TT-054"]
related: []
updated: 2026-11-07
---

# Requirements: TT-054

_EARS wording. "On a phone" means a viewport narrower than 768px. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 3 requirements._

### REQ-TT-054-01: A top bar instead of the rail
- **Statement:** WHILE the app is shown on a phone, the system shall show no sidebar rail and shall show a top bar with a menu button, the "Jump to…" search and the account menu, each at least 44px tall and wide, and the page below it shall use the full width of the screen.
- **Type:** functional (UI)
- **Source:** ticket "Expected"
- **Acceptance criteria:**
  - No `Sidebar` landmark while the menu is closed; `main` is as wide as the viewport; the three controls are at least 44×44px.
  - "Jump to…" opens the search; the account button opens the account menu.

### REQ-TT-054-02: The menu opens the sidebar over the page
- **Statement:** WHEN the menu button is tapped on a phone, the system shall open the sidebar over the page (the page keeps its width), and WHEN the person navigates from it or taps outside it, the system shall close it.
- **Type:** functional (UI)
- **Source:** ticket "Expected"; the TT-052 phone sidebar behaviour
- **Acceptance criteria:**
  - Tapping the menu shows the projects and Workspace links; tapping "All ideas" opens `/ideas` and the sidebar is gone; tapping the backdrop closes it.

### REQ-TT-054-03: Desktop unchanged
- **Statement:** WHILE the viewport is 768px or wider, the system shall show the sidebar (open or as its icon rail) as before and no top bar.
- **Type:** functional (UI)
- **Source:** ticket "Desktop must stay exactly as it is"
- **Acceptance criteria:**
  - At 1440×900 there is no top bar and the sidebar landmark is present; the existing desktop suite passes unchanged.
