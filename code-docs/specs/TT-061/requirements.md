---
title: "Requirements: TT-061"
summary: "Requirements of TT-061: A chevron shows or hides a session's agents; Collapsed unless an agent is running; The choice is remembered per person in this browser and 3 more."
type: "spec"
status: "done"
tags: ["spec", "tt-061"]
aliases: ["TT-061"]
related: []
updated: 2026-11-07
---

# Requirements: TT-061

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 6 requirements._

### REQ-TT-061-01: A chevron shows or hides a session's agents
- **Statement:** WHERE a listed session has listed agents, the Sessions page shall show under its row a button with `aria-expanded` and `aria-controls` that names the number of agents, how many are open and the newest agent's start time, and that shows or hides the agents; clicking the row itself shall still open the session's details.
- **Type:** functional (UI)
- **Source:** ticket "Toggle", "Collapsed rows still say what's inside"
- **Acceptance criteria:**
  - "3 agents · 0 open · newest …" toggles the list; the row opens `?session=`.

### REQ-TT-061-02: Collapsed unless an agent is running
- **Statement:** WHEN a session's agents have no remembered choice, the page shall show them collapsed, unless one of them is open, in which case they start expanded.
- **Type:** functional (UI)
- **Source:** ticket "Default"
- **Acceptance criteria:**
  - A session with only ended agents starts collapsed; one with an open agent starts expanded.

### REQ-TT-061-03: The choice is remembered per person in this browser
- **Statement:** WHEN a person collapses or expands a session's agents, the page shall keep that choice in this browser for that person after a reload, and shall work as with no choice when storage is unavailable.
- **Type:** functional (UI)
- **Source:** ticket "Remembered"
- **Acceptance criteria:**
  - After a reload both choices hold; nothing is sent to the server.

### REQ-TT-061-04: Collapse all and Expand all
- **Statement:** WHILE a listed session has agents, the page header shall offer "Collapse all" and "Expand all", which collapse or expand every listed session's agents.
- **Type:** functional (UI)
- **Source:** ticket "Collapse all / Expand all"
- **Acceptance criteria:**
  - Collapse all collapses the expanded ones (also a running one); Expand all expands all.

### REQ-TT-061-05: Filters decide what the chevron counts
- **Statement:** WHEN the list is filtered, the chevron shall count only the listed agents, and a session whose agents are all filtered out shall show no chevron.
- **Type:** functional (UI)
- **Source:** ticket "Unchanged"
- **Acceptance criteria:**
  - With status open, a session with one open and one ended agent says "1 agent · 1 open"; an open session with only ended agents has no chevron.

### REQ-TT-061-06: On a phone
- **Statement:** WHILE the screen is narrower than 768px, the chevron shall be at least 44px tall and toggle the agents as on a desktop.
- **Type:** functional (UI)
- **Source:** ticket "Notes" (TT-052)
- **Acceptance criteria:**
  - The phone test measures the button and expands the agents.
