# Tasks: TT-062

_Ordered. Status: G3 approved (main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | SVG, script and copies; links; compose mounts; `AppLogo` in the sidebar and sign-in cards; Playwright and unit tests; prod image check | REQ-TT-062-01..04 | TEST-TT-062-01..04 | done |
| 2 | CLAUDE.md, README; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-062-01..03 | `e2e/tests/app-logo.spec.ts` | REQ-TT-062-01..03 |
| TEST-TT-062-04 | `tests/test_favicon.py` | REQ-TT-062-04 |
