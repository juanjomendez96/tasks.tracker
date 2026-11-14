---
title: "Tasks: TT-037"
summary: "The ordered build tasks of TT-037, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-037"]
aliases: ["TT-037"]
related: []
updated: 2026-11-06
---

# Tasks: TT-037

_Ordered; one red-green-refactor cycle each; one commit for the task (`fix(TT-037): ...`). Status: draft for gate G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Playwright: every zoom × window at 1440 px has no blank band and the base scale where it already fills; seen failing at Quarters 3/6 months and Months 3 months. Then `layoutFor(…, available)`, `planFor`, the `ResizeObserver` in `Timeline.tsx` | REQ-TT-037-01, REQ-TT-037-02 | TEST-TT-037-01, TEST-TT-037-02 | done |
| 2 | Playwright: 1920 then 1440 px at Quarters 6 months; seen failing before task 1's code (blank band at 1920) | REQ-TT-037-03 | TEST-TT-037-03 | done |
| 3 | Playwright: Today pill and milestone chip at their dates, drag by 10 days' width saves +10 days, at the stretched scale; `evidence(page, "roadmap-quarter-filled")` | REQ-TT-037-04 | TEST-TT-037-04 | done |
| 4 | Full `make check`; CLAUDE.md roadmap line ("a short window stretches the scale to fill the box") | all | none (trace check) | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-037-01 | `e2e/tests/roadmap-fill.spec.ts` | REQ-TT-037-01 |
| TEST-TT-037-02 | `e2e/tests/roadmap-fill.spec.ts` (+ existing roadmap specs) | REQ-TT-037-02 |
| TEST-TT-037-03 | `e2e/tests/roadmap-fill.spec.ts` | REQ-TT-037-03 |
| TEST-TT-037-04 | `e2e/tests/roadmap-fill.spec.ts` | REQ-TT-037-04 |
