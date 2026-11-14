---
title: "Requirements: TT-044"
summary: "Requirements of TT-044: Every WIP limit change in the dialog is saved."
type: "spec"
status: "done"
tags: ["spec", "tt-044"]
aliases: ["TT-044"]
related: []
updated: 2026-11-07
---

# Requirements: TT-044

_EARS wording. Status: approved at G2 (see log.md). Total: 1 requirement._

### REQ-TT-044-01: Every WIP limit change in the dialog is saved
- **Statement:** WHEN a project admin changes a column's WIP limit in the column options dialog and leaves the field, the dialog shall send the new value if it differs from the last value saved from the dialog or shown by the board, even while the board has not refetched an earlier save.
- **Type:** functional (regression)
- **Source:** ticket, Problem and Expected outcome
- **Acceptance criteria:**
  - With the board's GET held after the page loaded: set 3, blur, clear, blur sends two PATCHes, `{"wip_limit": 3}` then `{"wip_limit": null}`, and the column ends with no limit.
  - Leaving the field again without a change sends nothing.
