# Tasks: TT-028

_Ordered; one red-green-refactor cycle and one commit each. Status: draft for gate G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | e2e: Days zoom (URL, scale, labels, close milestones apart), seen failing; then the zoom | REQ-TT-028-01 | TEST-TT-028-01 | todo |
| 2 | e2e: drag a bar by one day at Days, seen failing; then green | REQ-TT-028-02 | TEST-TT-028-02 | todo |
| 3 | `pixelRatioFor` checked from the page (Days over 24 months at ratio 2), seen failing; then used by Timeline | REQ-TT-028-03 | TEST-TT-028-03 | todo |
| 4 | Docs: README roadmap zooms, CLAUDE.md roadmap line | all (documentation) | none (trace check) | todo |

## Test plan (Playwright, `e2e/tests/roadmap-days.spec.ts`)
| Test | Verifies |
|---|---|
| TEST-TT-028-01 | REQ-TT-028-01 |
| TEST-TT-028-02 | REQ-TT-028-02 |
| TEST-TT-028-03 | REQ-TT-028-03 (the timeline's `data-pixel-ratio` at Days, 24 months, device scale factor 2) |
