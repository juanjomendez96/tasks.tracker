# Tasks: TT-051

_Ordered; one red-green-refactor cycle each. Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | unittests for `evidence_names`, `changed_specs`, `screenshots` (filters and `--dir`'s no-filter case); seen failing (missing functions). Then the functions and `main`; CLAUDE.md, README | REQ-TT-051-01, REQ-TT-051-02 | TEST-TT-051-01, TEST-TT-051-02 | todo |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-051-01 | `tests/test_publish_evidence.py` | REQ-TT-051-01 |
| TEST-TT-051-02 | `tests/test_publish_evidence.py` | REQ-TT-051-02 |
