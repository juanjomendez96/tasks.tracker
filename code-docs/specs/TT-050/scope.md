---
title: "Scope: TT-050 Forecast timing test fails on the CI runner under xdist"
summary: "Change type: bug fix in a test (released as fix:, patch). Ticket: TT-050. Bundled with TT-049 and TT-051 on fix/tt-049-051-tooling. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07)."
type: "spec"
status: "done"
tags: ["spec", "tt-050"]
aliases: ["TT-050"]
related: []
updated: 2026-11-07
---

# Scope: TT-050 Forecast timing test fails on the CI runner under xdist

_Change type: bug fix in a test (released as `fix:`, patch). Ticket: TT-050. Bundled with TT-049 and
TT-051 on `fix/tt-049-051-tooling`. Status: G1 approved by the main session on the maintainer's behalf
(delegation, 2026-11-07)._

## Goal
`test_forecasts_answer_within_a_second_on_1000_tasks` fails only when the forecast code itself gets
slower, not when other pytest workers share the runner's CPU.

## Problem report
- **Observed (PR #40, CI):** the guard `took < 3.0` failed at 4.8 s on a 2 vCPU runner running 4 xdist
  workers; it passed on a rerun. Typical times are 0.1-0.4 s.
- **Cause:** the test measures wall-clock time (`time.perf_counter()`). With 4 workers on 2 vCPUs, each
  worker is runnable only part of the time, so the wall clock also counts the time the process waits for
  a CPU that another worker holds.
- **Expected:** a measure that other processes cannot inflate, with the same 3 s guard.
- **Reproduce:** not deterministically (load-dependent); the unit of the fix is shown by a test that a
  waiting coroutine costs no measured time.

## Decisions (taken by the building agent inside the ticket; G1 approved by the main session)
| # | Question | Options | Decision |
|---|---|---|---|
| D1 | What to time | (a) the CPU time of the test process (`time.process_time()`) around each request; (b) wall time of the service call instead of the HTTP request; (c) wall time, but run the test alone (xdist group or a serial phase) | **(a)**. The app runs inside the test process (httpx `ASGITransport`), so its CPU time is exactly the forecast's own work (queries' row decoding, the replay of moves, the Monte Carlo walk), and time spent waiting for a CPU or for Postgres is not counted. (b) still counts waiting for a CPU, and the HTTP layer is a small part of the time. (c) `xdist_group` only pins tests to one worker (and needs `--dist loadgroup`); the other workers keep running beside it. A real serial phase needs a second pytest run in `make test` and `ci.yml`, which makes every run longer. |
| D2 | The 3 s guard | (a) keep 3 s; (b) raise it | **(a)**: raising it makes the test meaningless. |

## In scope
- `backend/tests/test_forecast.py`: the timing test measures CPU time; a small helper and its test.

## Out of scope
- The forecast code (it is not slow: 0.1-0.4 s typical).
- `ci.yml`, xdist settings, other timing tests.
- Postgres time (the queries' own time is not part of what flaked; see risk).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend tests | A | Test change only. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | no | |

## Safety impact
None.
