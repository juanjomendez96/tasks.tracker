---
title: "Tasks: TT-061"
summary: "The ordered build tasks of TT-061, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-061"]
aliases: ["TT-061"]
related: []
updated: 2026-11-07
---

# Tasks: TT-061

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-061): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Playwright (desktop and phone) seen failing; then `expanded.ts`, the toggle, the header buttons; TEST-TT-027-07 opens the agents first | REQ-TT-061-01..06 | TEST-TT-061-01..06 | done |
| 2 | CLAUDE.md; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-061-01 | `e2e/tests/sessions-agents.spec.ts` | REQ-TT-061-01 |
| TEST-TT-061-02 | `e2e/tests/sessions-agents.spec.ts` | REQ-TT-061-02 |
| TEST-TT-061-03 | `e2e/tests/sessions-agents.spec.ts` | REQ-TT-061-03 |
| TEST-TT-061-04 | `e2e/tests/sessions-agents.spec.ts` | REQ-TT-061-04 |
| TEST-TT-061-05 | `e2e/tests/sessions-agents.spec.ts` | REQ-TT-061-05 |
| TEST-TT-061-06 | `e2e/tests/phone/sessions.spec.ts` | REQ-TT-061-06 |
