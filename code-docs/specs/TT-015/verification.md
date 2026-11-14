---
title: "Verification: TT-015"
summary: "Which test verified which requirement of TT-015, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-015"]
aliases: ["TT-015"]
related: []
updated: 2026-11-03
---

# Verification: TT-015

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-015-01 | REQ-TT-015-01 | `make e2e` (tests/url-filters.spec.ts: roadmap, analytics, ideas), full suite twice | 44e2b6d | 2026-11-03 | pass |
| TEST-TT-015-02 | REQ-TT-015-02 | `make e2e` (tests/url-filters.spec.ts "changing one filter keeps every other URL parameter"; existing roadmap, analytics and ideas URL tests unchanged; roadmap URL test 10/10 with --repeat-each 10) | 315c414 | 2026-11-03 | pass |

## Independent review
Self-review by the building agent: the three regression tests failed on the bug itself (first change lost on each page), then passed with the helper. The once-flaky roadmap URL test passed 10 of 10 repeats; full Playwright suite 92/92 twice on the tt-015 stack; `tsc` clean. No backend change. TEST-TT-015-02 guards behaviour that already worked (other params kept), so it could not be seen failing before the fix; it protects the new helper from regressing it.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
