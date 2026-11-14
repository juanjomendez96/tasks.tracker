---
title: "Design: TT-021"
summary: "Frontend: features/analytics/Forecast.tsx on the Dates tab (target select, three dates with \"likely by … (85 %)\", history line, \"how many by\" date input); a column on TT-017's milestone rows. URL keys via useSetSearchParam."
type: "spec"
status: "done"
tags: ["spec", "tt-021"]
aliases: ["TT-021"]
related: []
updated: 2026-11-03
---

# Design: TT-021

## Approach
A small module `services/forecast.py` holds two pure functions and one service function:
- `history(ctx, target) -> list[int]`: 42 daily counts of first done entries (REQ-02), using `first_done_entries` from `analytics.py`; for a milestone target it builds the context without board/tag filters.
- `simulate(history, remaining, today, rng, by=None) -> Result`: the loop of REQ-03 with the horizon (REQ-05) and the run budget (REQ-10): `runs = clamp(2_000_000 // max(estimated_days, 1), 1_000, 10_000)` where `estimated_days = ceil(remaining / mean)` capped at 730. Percentile = nearest rank on the sorted finish days (`days[ceil(p * runs) - 1]`). "How many by" = 15th percentile of run totals at `by`, capped at `remaining`.
- `forecast(db, principal, project_ref, *, target, by, board, tag, tz, rng=None)`: builds the context with `analytics._context` (which does the project-admin check, REQ-09), picks the open tasks of the target, seeds `rng = random.Random(f"{project_id}:{today}:{target}")` unless one is passed (REQ-03), returns `schemas.ForecastOut`.
Route: `GET /api/projects/{ref}/analytics/forecast?target=open|milestone:<id>&by=YYYY-MM-DD&board&tag&tz`. The milestone rows of TT-017 call it once per milestone (or one call with `target=milestones` returning all rows; decided at build time, both under the same budget). Drill-downs `forecast_remaining` / `forecast_history` are added to `_drill_items`.

Frontend: `features/analytics/Forecast.tsx` on the Dates tab (target select, three dates with "likely by … (85 %)", history line, "how many by" date input); a column on TT-017's milestone rows. URL keys via `useSetSearchParam` (TT-015).

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Monte Carlo on daily throughput | Standard, explainable, no estimates needed. | Linear extrapolation of the mean: hides variance, gives one false-precise date. | |
| Python `random`, no numpy | No new SOUP; the cost bound keeps it fast enough. | numpy: a large new dependency for one loop. | |
| Seed from (project, today, target) | Same numbers all day; reproducible. | Fresh randomness: dates jump on every reload. | |
| Computed on read, not stored | Read-only analytics rule; no migration. | A forecasts table: stale data and a migration. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/forecast.py` | new | `history`, `simulate`, `forecast` | REQ-TT-021-01 to 07, 10 |
| `services/analytics.py` | drill KPIs | `forecast_remaining`, `forecast_history` | REQ-TT-021-08 |
| `api/analytics.py` | route | `GET /projects/{ref}/analytics/forecast` → `ForecastOut` | REQ-TT-021-01, 09 |
| `schemas.py` | `ForecastOut` (`remaining`, `enough_history`, `history_days`, `history_done`, `p50`, `p85`, `p95`, `beyond_horizon`, `by`, `by_count`, `runs`) | | REQ-TT-021-01 to 07 |
| `features/analytics/Forecast.tsx`, milestone rows | new card, new column | | REQ-TT-021-06, 11 |

## SOUP changes
N/A.
