---
title: "Verification: TT-028"
summary: "Which test verified which requirement of TT-028, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-028"]
aliases: ["TT-028"]
related: []
updated: 2026-11-03
---

# Verification: TT-028

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-028-01 | REQ-TT-028-01 | `make e2e` (tests/roadmap-days.spec.ts), full suite twice | 1a40891 | 2026-11-03 | pass |
| TEST-TT-028-02 | REQ-TT-028-02 | `make e2e` (tests/roadmap-days.spec.ts), full suite twice | 1a40891 | 2026-11-03 | pass |
| TEST-TT-028-03 | REQ-TT-028-03 | `make e2e` (tests/roadmap-days.spec.ts, device scale factor 2), full suite twice | 1a40891 | 2026-11-03 | pass |

## Independent review
Self-review by the building agent: the three tests failed first (no Days button; a 40 px drag at the Months scale saved the wrong day; no pixel ratio reported), then passed. Full Playwright suite 123/123 twice on the tt-028 stack (the first run had 5 failures from a setup error, `E2E_API_URL` not set for the worktree stack; they passed once set, before the second full run). `tsc -b` clean; stdlib unit tests pass. No backend change. Screenshot `roadmap-days-zoom` checked: every day labelled, milestones a day apart stand apart.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
