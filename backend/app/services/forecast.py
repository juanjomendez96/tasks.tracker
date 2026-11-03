"""Forecasts of when open work is done (TT-021): a Monte Carlo walk over daily throughput.

The history is the number of tasks first done on each of the 42 local days before today. Each run
walks forward from tomorrow, draws one history day at random per day and subtracts its count from
the tasks left. Percentile dates are the earliest dates reached by at least that share of runs.
Read only, like the rest of Analytics; the random source is a parameter so tests are exact.
"""

import math
import random
from bisect import bisect_left
from itertools import accumulate
from dataclasses import dataclass, field
from datetime import date, timedelta

HISTORY_DAYS = 42
HORIZON_DAYS = 730
MAX_RUNS = 10_000
MIN_RUNS = 1_000
BUDGET = 2_000_000  # runs x simulated days
MIN_DONE = 10  # fewer done tasks in the history: too little to forecast
PERCENTILES = (50, 85, 95)  # whole percents: integer ranks, no float rounding
BY_PERCENT = 15  # "how many by": the 15th percentile, so 85 % of runs reach at least it


@dataclass
class Simulation:
    runs: int
    finish_days: list[int | None]  # per run: days from today until nothing is left (None: > horizon)
    p50: date | None = None
    p85: date | None = None
    p95: date | None = None
    beyond_horizon: bool = False
    by_totals: list[int] = field(default_factory=list)  # per run: tasks done by the end of `by`
    by_count: int | None = None


def runs_for(history: list[int], remaining: int) -> int:
    """10,000 runs, fewer when the work would take long, so runs x days stays within the budget."""
    mean = sum(history) / len(history) if history else 0
    expected = HORIZON_DAYS if mean == 0 else min(math.ceil(remaining / mean), HORIZON_DAYS)
    return max(MIN_RUNS, min(MAX_RUNS, BUDGET // max(expected, 1)))


def _rank(n: int, percent: int) -> int:
    """Index of the nearest-rank percentile in a sorted list of `n` values: ceil(p * n / 100) - 1."""
    return max(-(-percent * n // 100) - 1, 0)


def simulate(
    history: list[int],
    remaining: int,
    today: date,
    rng: random.Random,
    *,
    by: date | None = None,
    runs: int | None = None,
) -> Simulation:
    """Walk `runs` futures from tomorrow; see the module docstring."""
    runs = runs or runs_for(history, remaining)
    by_days = min((by - today).days, HORIZON_DAYS) if by else 0
    mean = sum(history) / len(history) if history else 0
    expected = HORIZON_DAYS if mean == 0 else math.ceil(remaining / mean)
    block = min(HORIZON_DAYS, max(2 * expected, by_days, 8))  # days drawn at once, in C
    finish_days: list[int | None] = []
    by_totals: list[int] = []
    for _ in range(runs):
        sums: list[int] = []  # tasks done by the end of day 1, 2, ...
        while True:
            more = list(accumulate(rng.choices(history, k=min(block, HORIZON_DAYS - len(sums)))))
            base = sums[-1] if sums else 0
            sums += [base + x for x in more]
            if (sums[-1] >= remaining and len(sums) >= by_days) or len(sums) >= HORIZON_DAYS:
                break
        finish_days.append(bisect_left(sums, remaining) + 1 if sums[-1] >= remaining else None)
        if by_days:
            by_totals.append(min(sums[by_days - 1], remaining))

    out = Simulation(runs=runs, finish_days=finish_days, by_totals=by_totals)
    ordered = sorted(finish_days, key=lambda d: math.inf if d is None else d)
    dates = []
    for percent in PERCENTILES:
        d = ordered[_rank(runs, percent)]
        dates.append(None if d is None else today + timedelta(days=d))
        out.beyond_horizon = out.beyond_horizon or d is None
    out.p50, out.p85, out.p95 = dates
    if by_days:
        out.by_count = sorted(by_totals)[_rank(runs, BY_PERCENT)]
    return out
