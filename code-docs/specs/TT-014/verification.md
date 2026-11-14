---
title: "Verification: TT-014"
summary: "Which test verified which requirement of TT-014, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-014"]
aliases: ["TT-014"]
related: []
updated: 2026-11-03
---

# Verification: TT-014

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-014-01 | REQ-TT-014-01 | `make e2e` (tests/board-columns.spec.ts), full suite twice | ddc6357 | 2026-11-03 | pass |
| TEST-TT-014-02 | REQ-TT-014-02 | `make e2e` (tests/board-columns.spec.ts), full suite twice | ddc6357 | 2026-11-03 | pass |
| TEST-TT-014-03 | REQ-TT-014-03 | `make e2e` (tests/board-columns.spec.ts), full suite twice | ddc6357 | 2026-11-03 | pass |
| TEST-TT-014-04 | REQ-TT-014-04 | `make e2e` (tests/board-columns.spec.ts), full suite twice | ddc6357 | 2026-11-03 | pass |
| TEST-TT-014-05 | REQ-TT-014-05 | `make e2e` (tests/board-columns.spec.ts), full suite twice | ddc6357 | 2026-11-03 | pass |
| TEST-TT-014-06 | REQ-TT-014-06 | `make e2e` (tests/board-columns.spec.ts), full suite twice | ddc6357 | 2026-11-03 | pass |
| TEST-TT-014-07 | REQ-TT-014-07 | `make e2e` (tests/board-columns.spec.ts), full suite twice | ddc6357 | 2026-11-03 | pass |

## Independent review
Self-review by the building agent: each test seen failing (no controls; editors still saw the settings link), then passing. Fixed on the way: the done checkbox now shows the change at once; the delete confirmation stacks over the options dialog. Full Playwright suite 89/89 twice on the tt-014 stack; `tsc` clean. No backend change.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
