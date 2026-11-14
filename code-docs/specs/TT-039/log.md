---
title: "Activity log: TT-039"
summary: "Append-only record of the phases, gates and agent work of TT-039."
type: "spec"
status: "done"
tags: ["spec", "tt-039"]
aliases: ["TT-039"]
related: []
updated: 2026-11-07
---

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
| 2026-11-06T23:59Z | 4 | claude (claude-opus-5-5, background agent) | Three full parallel e2e runs in a row green on 15cab50 (154 s, 154 s, 173 s) | verification.md |
| 2026-11-07T00:05Z | 4 | claude (claude-opus-5-5, background agent) | Coordinator reported `canvas.spec.ts:133` and `roadmap.spec.ts:496` failing under load: both stressed with `--repeat-each` on 4 workers; the canvas pan assertion and the seeded project name hardened (7c26a13) | e2e/tests/canvas.spec.ts, e2e/helpers.ts |
| 2026-11-07T00:20Z | 5 | claude (claude-opus-5-5, background agent) | `make check` green on 7c26a13 (161 s); serial vs parallel back to back: `make test` 32 s vs 15 s, `make e2e` 287 s vs 159 s and 144 s; trace check run | verification.md |
| 2026-11-07T00:20Z | 6 | pending | G4 waiting (relayed by the main session) | verification.md |
| 2026-11-07T00:22Z | 6 | main session (on the maintainer's behalf) | G4 approved (overnight delegation, 2026-11-07): docs, verification and PR summary, including D7 (one account per worker), D8 (`@alone` project), D9 (the four test fixes) and the amended ADR-0012. Push after TT-041 merges; on rebase this ADR becomes 0013 (TT-041 adds its own 0012) | verification.md |
| 2026-11-07T00:22Z | 6 | claude (claude-opus-5-5, background agent) | Follow-up ideas added to the board: #463 (live stream checks permissions once per burst), #464 (WIP-limit clear lost before the refetch) | scope.md |
| 2026-11-07T00:36Z | 6 | claude (claude-opus-5-5, background agent) | Rebased onto main 9714174 (TT-040, TT-041). ADR renumbered 0012 -> 0013 (`docs/adr/0013-run-test-suites-in-parallel.md`; TT-041 took 0012); earlier rows keep the old number. TT-041's `ensure_personal` had the same key race: a test for two personal projects at once failed 3/3 with a unique violation, then passed with the same lock (REQ-TT-039-04 extended); CLAUDE.md merged with TT-042's hook sentence | docs/adr/0013-run-test-suites-in-parallel.md, backend/app/services/projects.py, backend/tests/test_parallel.py |
| 2026-11-07T00:46Z | 6 | claude (claude-opus-5-5, background agent) | PR #38 CI backend job failed: `database "tracker_test" does not exist`. Cause: the xdist controller rewrites DATABASE_URL to `tracker_test` and workers inherited it as their admin URL; locally `tracker_test` existed. Reproduced by dropping `tracker_test` (455 errors); a test for `database_urls` failed first (no function); fixed with `TRACKER_TEST_ADMIN_URL`; 456 passed on 4 workers without `tracker_test`, and serially | backend/tests/conftest.py, backend/tests/test_parallel.py |
