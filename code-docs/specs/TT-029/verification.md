---
title: "Verification: TT-029"
summary: "Which test verified which requirement of TT-029, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-029"]
aliases: ["TT-029"]
related: []
updated: 2026-11-04
---

# Verification: TT-029

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-029-01 | REQ-TT-029-01 | `make test` (backend/tests/test_roadmap.py), full suite 371 passed | 3c66432 | 2026-11-03 | pass |
| TEST-TT-029-02 | REQ-TT-029-02 | `make e2e` (tests/roadmap-status.spec.ts), full suite twice | 73fb159 | 2026-11-03 | pass |
| TEST-TT-029-03 | REQ-TT-029-03 | `make e2e` (tests/roadmap-status.spec.ts), full suite twice | 73fb159 | 2026-11-03 | pass |
| TEST-TT-029-04 | REQ-TT-029-04 | `make e2e` (tests/roadmap-status.spec.ts), full suite twice | 73fb159 | 2026-11-03 | pass |
| TEST-TT-029-05 | REQ-TT-029-05 | `make e2e` (tests/sidebar.spec.ts), full suite twice | 91fc399 | 2026-11-03 | pass |

## Independent review
Self-review by the building agent (not independent). The four new Playwright tests failed first for the right reasons (no `data-colors`, no tooltip, no Statuses legend, the collapsed rail did not open on hover), then passed. Full Playwright suite 127/127 twice on the tt-029 stack; backend 371 passed; ruff check and format clean; `tsc -b` clean; stdlib unit tests pass. Screenshots `roadmap-status-colours`, `roadmap-hover-box` and `sidebar-hover-open` checked: bars by column (Todo blue, In Progress amber, Review in its set colour), the hover box beside the bar with key, title, status, priority, dates, milestone, board and the conflict flag; the sidebar opens over the board without moving it. Known limit: on a roadmap shorter than the box (one or two rows) the box can extend the scroll area while shown.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
