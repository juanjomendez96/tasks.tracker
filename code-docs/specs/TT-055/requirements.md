---
title: "Requirements: TT-055"
summary: "Requirements of TT-055: Board filter by milestone; Roadmap API narrows by milestone; Roadmap page Milestone select."
type: "spec"
status: "done"
tags: ["spec", "tt-055"]
aliases: ["TT-055"]
related: []
updated: 2026-11-07
---

# Requirements: TT-055

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 3 requirements._

### REQ-TT-055-01: Board filter by milestone
- **Statement:** WHEN a person picks a milestone (or "No milestone") in the board's Milestone filter, the board shall show only the tasks in that milestone (or in none), the choice shall be kept in the URL as `milestone=<id>` (or `none`), counted among the active filters and stored in a saved view, and the same control shall be in the phone Filters sheet.
- **Type:** functional (UI)
- **Source:** ticket "Expected outcome"
- **Acceptance criteria:**
  - Picking a milestone hides the other tasks; the URL has `milestone=<id>`; a reload keeps it; "No milestone" shows only tasks without one.
  - Saved as a view, the view's tab brings the filter back.
  - On a phone the Filters sheet has the Milestone select.

### REQ-TT-055-02: Roadmap API narrows by milestone
- **Statement:** WHEN the roadmap is asked with `milestone=<id>` (or `none`), the system shall return only the bars and unscheduled tasks in that milestone (or in none); MCP `get_roadmap` shall take the same argument and return the same data; any other value shall be refused as invalid.
- **Type:** functional (API, MCP)
- **Source:** ticket "Roadmap"; design choice (server side, see design.md)
- **Acceptance criteria:**
  - Bars and unscheduled lists hold only the milestone's tasks; `none` only tasks without one; `milestone=x` is a 422.
  - MCP returns what REST returns for the same filters.

### REQ-TT-055-03: Roadmap page Milestone select
- **Statement:** The roadmap page shall have a Milestone select next to Board and Tag listing the project's milestones and "No milestone", kept in the URL as `milestone`, and shall show only that milestone's tasks.
- **Type:** functional (UI)
- **Source:** ticket "Roadmap"
- **Acceptance criteria:**
  - Picking a milestone sets `milestone=<id>` and hides the other bars; a reload keeps it.
