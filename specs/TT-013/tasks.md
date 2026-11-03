# Tasks: TT-013

_Ordered; one red-green-refactor cycle and one commit each. Status: waiting for G1 and G2+G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Collapse/expand button and the collapsed strip with name, count and marks; keyboard | REQ-TT-013-01, REQ-TT-013-02, REQ-TT-013-05 | TEST-TT-013-01, TEST-TT-013-02, TEST-TT-013-05 | todo |
| 2 | Drop on a collapsed column | REQ-TT-013-03 | TEST-TT-013-03 | todo |
| 3 | Remember per board in this browser; guarded storage | REQ-TT-013-04 | TEST-TT-013-04 | todo |
| 4 | Docs: README board section, CLAUDE.md | all (documentation) | none (trace check) | todo |

## Test plan (Playwright, `e2e/tests/columns.spec.ts`)
| Test | Verifies |
|---|---|
| TEST-TT-013-01 | REQ-TT-013-01: collapse hides cards, expand shows them; `aria-expanded` |
| TEST-TT-013-02 | REQ-TT-013-02: strip shows name, count, filtered count, over-limit warning |
| TEST-TT-013-03 | REQ-TT-013-03: drag a card onto the strip moves it (API) and the count rises |
| TEST-TT-013-04 | REQ-TT-013-04: reload keeps it, other board unaffected, other browser context expanded, no API request, broken storage value ignored |
| TEST-TT-013-05 | REQ-TT-013-05: keyboard toggle keeps focus; no animation under reduced motion |
