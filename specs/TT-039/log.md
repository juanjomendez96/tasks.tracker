# Activity log: TT-039

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-06T23:15Z | 0 | claude (claude-opus-5-5, background agent) | Ticket TT-039 started in its own worktree on branch `fix/tt-039-parallel-tests` (from main 772368f), stack `tt-039` (web 6273, api 9100, db 6532) | conversation |
| 2026-11-06T23:25Z | 0 | claude (claude-opus-5-5, background agent) | Measured before: `make test` 31 s (430 passed), `make e2e` 283 s (145 passed) | scope.md |
| 2026-11-06T23:40Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope with D1-D6, 5 requirements, 4 risks, design, 6 tasks; ADR-0012 | specs/TT-039/ |
| 2026-11-06T23:40Z | 1 | main session (on the maintainer's behalf) | G1 approved: the maintainer delegated all gates to the main session overnight (2026-11-07) and the building agent was told to decide inside the scope and record it | scope.md |
| 2026-11-06T23:40Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved under the same delegation; ADR-0012 Accepted | requirements.md, risk.md, design.md, tasks.md, docs/adr/0012-run-test-suites-in-parallel.md |
| 2026-11-06T23:45Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 1-3 built test-first: the `worker_database` test failed (no function), the concurrent `create_project` test failed 3/3 with a unique violation on `projects_key_key`, the config unittests failed; then green. `make test` on 4 workers: 432 passed | backend/tests/test_parallel.py, tests/test_parallel_tests.py |
| 2026-11-06T23:55Z | 4 | claude (claude-opus-5-5, background agent) | The first parallel e2e runs were red (5, 7 and 8 failures): live-update tests on canvas and board pages, a menu losing focus, API or page reads right after an action, and the 1,000-task test's own one-second budgets. A `/health` probe showed the single API process stalling 300-1,200 ms while that test seeded. Decided D7 (an account per worker), D8 (`@alone` project) and D9 (four test fixes) inside the scope; they came after G2+G3 and are flagged for G4 | scope.md, design.md |
| 2026-11-06T23:55Z | 4 | claude (claude-opus-5-5, background agent) | ADR-0012 amended before its first commit to name D7 and D8 (accepted on the delegated approval earlier in this change, never merged); to be confirmed at G4 | docs/adr/0012-run-test-suites-in-parallel.md |
