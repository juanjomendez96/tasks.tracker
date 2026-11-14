---
title: "Verification: TT-039"
summary: "Which test verified which requirement of TT-039, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-039"]
aliases: ["TT-039"]
related: []
updated: 2026-11-07
---

# Verification: TT-039

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: `backend/tests/test_parallel.py` failed on import (no `worker_database`), and its concurrent
`create_project` test failed 3 runs out of 3 with `UniqueViolationError` on `projects_key_key` before the
advisory lock. `tests/test_parallel_tests.py` failed on every check (no xdist, no `addopts`, `make test`
without `PYTEST_ADDOPTS`, `workers: 1`, no `alone` project, no per-worker accounts, docs silent).

## Timings (stack `tt-039`, 12-core laptop; other agents' stacks ran at the same time, load 5 to 17)
| Run | Before | After |
|---|---|---|
| `make test`, first baseline on main 772368f (load 2.8) | 31 s (430 passed in 29.6 s) | |
| `make test`, back to back on 7c26a13 (load 5-6): `PYTEST_ADDOPTS="-n 0"` vs default | 32 s (432 in 31.2 s) | 15 s (432 in 13.3 s) |
| `make test` worker scan on 15cab50 (load 5): `-n 2 / 4 / 6 / 8` | | 27 / 14 / 16 / 15 s |
| `make e2e`, first baseline on main 772368f (load 2.4) | 283 s (145 passed, 4.7 min) | |
| `make e2e`, back to back on 7c26a13 (load 5-11): `E2E_WORKERS=1` vs default | 287 s (4.8 min) | 159 s (2.6 min), then 144 s (2.4 min) |
| `make e2e`, other green parallel runs (load 8-17) | | 89 s*, 154 s, 154 s, 173 s; 161 s for the whole `make check` |

\* run 4 on an earlier commit, red only on the canvas pan assertion fixed since.

About 60 s of a parallel run is the `@alone` tail (the 1,000-task analytics test alone is 35-58 s,
mostly seeding through one API process), which runs after the parallel part on one worker.

## Parallel e2e stability
- Before the fixes (D7-D9): red runs with 5, 7, 8, 1, 1 and 1 failures (all diagnosed in scope.md).
- Three full parallel runs in a row green on 15cab50 (2026-11-07, `make e2e`, 145 passed each: 154 s,
  154 s, 173 s).
- After the coordinator reported `canvas.spec.ts:133` and `roadmap.spec.ts:496` failing under load:
  both tests run with `--repeat-each` on 4 workers (16, 20, 24 copies): a canvas pan assertion and a seed
  name collision showed up and were fixed (7c26a13); the final 24 copies passed. Then on 7c26a13: `make check`
  (145 passed, 161 s for the whole check) and two more full parallel runs (159 s, 144 s): three green in a row on the final code too.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-039-01 | REQ-TT-039-01 | `make test` inside `make check` (432 passed on 4 workers) | 7c26a13 | 2026-11-07 | pass |
| TEST-TT-039-02 | REQ-TT-039-02 | `python3 -m unittest discover -s tests` (116 OK, inside `make check`) + timings above | 7c26a13 | 2026-11-07 | pass |
| TEST-TT-039-03 | REQ-TT-039-03 | unittest (116 OK) + `make e2e` inside `make check` (145 passed) + three parallel runs in a row on 15cab50 and again on 7c26a13 | 7c26a13 | 2026-11-07 | pass |
| TEST-TT-039-04 | REQ-TT-039-04 | `make test` inside `make check` | 7c26a13 | 2026-11-07 | pass |
| TEST-TT-039-05 | REQ-TT-039-05 | `python3 -m unittest discover -s tests` (116 OK, inside `make check`) | 7c26a13 | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- The speedup is about 2x for each suite, not "several times": the backend is bound by per-test setup
  against one Postgres (4 workers is the knee), and e2e by the single API process (D8). Accepted.
- D7-D9 were decided after G2+G3, inside the ticket ("per-worker accounts if needed"); ADR-0013 was
  amended before it was first committed. To be confirmed at G4.
- The live stream checks permissions once per event per open stream; under bulk writes this stalls the
  API (the root of D8). Not changed here; proposed as an idea.
- The column dialog ignores a WIP-limit clear made before the board refetched the previous save
  (found by D9). Not changed here; proposed as an idea.
- `e2e` `tsc --noEmit` reports one error in `analytics-export.spec.ts:98` that exists on main; untouched.
- CI's backend job gets `-n auto` (2 workers on the 2-vCPU runner) from `addopts`; its effect on the job's
  minutes can only be seen on the PR run.
- `docs/samd/traceability.md` is regenerated after the rebase onto main, to avoid a conflict.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
