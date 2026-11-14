---
title: "Verification: TT-031"
summary: "Which test verified which requirement of TT-031, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-031"]
aliases: ["TT-031"]
related: []
updated: 2026-11-04
---

# Verification: TT-031

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

All tests were first run on commit `4713242` (tests only) and seen failing: 7 of 7 failed because the
board menu trigger did not exist. To show that REQ-TT-031-06 failed for the right reason, its check was
also run with the wait on the trigger removed: the old `nav "Boards"` scrolled sideways at 1280 px and at
390 px.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-031-01 | REQ-TT-031-01 | `npx playwright test` (full suite, run 1 and run 2: 130/130 each) | 15f5526 | 2026-11-04 | pass |
| TEST-TT-031-02 | REQ-TT-031-02 | `npx playwright test` (full suite, run 1 and run 2) | 15f5526 | 2026-11-04 | pass |
| TEST-TT-031-03 | REQ-TT-031-03 | `npx playwright test` (full suite, run 1 and run 2) | 15f5526 | 2026-11-04 | pass |
| TEST-TT-031-04 | REQ-TT-031-04 | `npx playwright test` (full suite, run 1 and run 2) | 15f5526 | 2026-11-04 | pass |
| TEST-TT-031-05 | REQ-TT-031-05 | `npx playwright test` (full suite, run 1 and run 2) | 15f5526 | 2026-11-04 | pass |
| TEST-TT-031-06 | REQ-TT-031-06 | `npx playwright test` (full suite, run 1 and run 2; 1280 px and 390 px) | 15f5526 | 2026-11-04 | pass |

After those runs, the spec gained only a wait for the menu's pop-in animation before each screenshot
(so the evidence is not caught half-faded); `npx playwright test board-switcher` then passed 7/7.

Other checks on 15f5526: `npm run typecheck` clean; `npm run build` clean; `npm audit --omit=dev` reports no
known vulnerabilities. The backend was not changed, and its tests were not run for this change. The three updated
assertions in `analytics.spec.ts`, `analytics-people.spec.ts` and `roadmap.spec.ts` pass in both full runs.

Evidence: `e2e/evidence/board-switcher.png` (desktop, menu open) and `e2e/evidence/board-switcher-phone.png`
(390 px, menu open). Both were looked at.

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- Radix names the menu after its trigger through `aria-labelledby`, so the menu read "Board: …". Resolved:
  `aria-labelledby={undefined}` with `aria-label="Boards"` on the content.
- The phone screenshot was taken mid-animation. Resolved with a wait for the animations to finish (test-only).

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
