---
title: "Design: TT-050"
summary: "Status: G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR."
type: "spec"
status: "done"
tags: ["spec", "tt-050"]
aliases: ["TT-050"]
related: []
updated: 2026-11-07
---

# Design: TT-050

_Status: G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR._

## Approach
In `backend/tests/test_forecast.py`:
```python
async def cpu_seconds(awaitable):
    """CPU time this process spends until `awaitable` is done (TT-050)."""
    started = time.process_time()
    result = await awaitable
    return time.process_time() - started, result
```
The timing test wraps each `get(...)` in it, keeps `< 3.0` and prints both CPU and wall time.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| CPU time of the test process (D1) | The app runs in-process, so it is the forecast's own work; other workers cannot inflate it. | Service call timed by wall clock: still counts waiting for a CPU. `xdist_group`: does not stop the other workers. Serial phase: changes `make test` and `ci.yml`, slower runs. | |
| Keep 3 s (D2) | Still catches a 10x regression. | Raise the limit: meaningless. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `backend/tests/test_forecast.py` | `cpu_seconds`, timing test | | REQ-TT-050-01 |

## SOUP changes
None.
