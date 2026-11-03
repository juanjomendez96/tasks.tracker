"""Forecasts of when open work is done (TT-021): a Monte Carlo walk over daily throughput.

The history is the number of tasks first done on each of the 42 local days before today. Each run
walks forward from tomorrow, draws one history day at random per day and subtracts its count from
the tasks left. Percentile dates are the earliest dates reached by at least that share of runs.
Read only, like the rest of Analytics; the random source is a parameter so tests are exact.
"""

import math
import random
import re
from bisect import bisect_left
from dataclasses import dataclass, field, replace
from datetime import date, timedelta
from itertools import accumulate, islice

from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.services import analytics
from app.services.analytics import Ctx, Item, TaskRow
from app.services.errors import Invalid
from app.services.principal import Principal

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
    finish_days: list[
        int | None
    ]  # per run: days from today until nothing is left (None: > horizon)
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


def _drawer(history: list[int], rng: random.Random):
    """`draw(k)`: k history days picked uniformly at random with replacement.

    Done in C where it can be: random bytes are mapped to history values with `bytes.translate`,
    and bytes above the largest multiple of len(history) are dropped, so every day stays equally
    likely. Falls back to `rng.choices` for histories a byte cannot hold (over 255 days or values)."""
    n = len(history)
    if n > 255 or max(history) > 254:
        return lambda k: rng.choices(history, k=k)
    valid = 256 - 256 % n
    table = bytes(history[b % n] if b < valid else 255 for b in range(256))

    def draw(k: int) -> bytes:
        out = b""
        while len(out) < k:
            out += (
                rng.randbytes((k - len(out)) * 256 // valid + 8)
                .translate(table)
                .replace(b"\xff", b"")
            )
        return out[:k]

    return draw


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
    # Days drawn at once: about what a run needs (more blocks follow when it needs more).
    block = min(HORIZON_DAYS, max(expected + 4 * math.isqrt(expected) + 8, by_days))
    draw = _drawer(history, rng)
    finish_days: list[int | None] = []
    by_totals: list[int] = []
    for _ in range(runs):
        sums: list[int] = []  # tasks done by the end of day 1, 2, ...
        while True:
            days = draw(min(block, HORIZON_DAYS - len(sums)))
            sums.extend(islice(accumulate(days, initial=sums[-1] if sums else 0), 1, None))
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


# --- The service ----------------------------------------------------------------------------------


@dataclass
class Target:
    name: str  # "open" or "milestone:<id>"
    ctx: Ctx  # whose tasks make the history: the filtered ones, or the whole project
    open: list[TaskRow]


def history(ctx: Ctx) -> tuple[list[int], list[Item]]:
    """Tasks first done on each of the 42 local days before today, and those first done entries."""
    first_day = ctx.today - timedelta(days=HISTORY_DAYS)
    counts = [0] * HISTORY_DAYS
    entries = []
    for entry in analytics.first_done_entries(ctx):
        local = entry.at.astimezone(ctx.tz).date()
        if first_day <= local < ctx.today:
            counts[(local - first_day).days] += 1
            entries.append(entry)
    return counts, sorted(entries, key=lambda e: e.at)


async def _target(db: AsyncSession, ctx: Ctx, target: str | None) -> Target:
    if target in (None, "", "open"):
        return Target("open", ctx, [t for t in ctx.tasks if ctx.is_open(t)])
    found = re.fullmatch(r"milestone:(\d+)", target)
    ids = {m.id for m in await analytics._milestones(db, ctx)}
    if not found or int(found.group(1)) not in ids:
        raise Invalid("target must be open or milestone:<id of a milestone of this project>")
    milestone_id = int(found.group(1))
    whole = replace(ctx, tasks=ctx.everything)  # a milestone counts every board and tag (F2)
    tasks = [t for t in ctx.everything if t.milestone_id == milestone_id and ctx.is_open(t)]
    return Target(f"milestone:{milestone_id}", whole, tasks)


def _rng(ctx: Ctx, target: str) -> random.Random:
    """The same numbers all day for the same target: seeded by project, local day and target."""
    return random.Random(f"{ctx.project_id}:{ctx.today.isoformat()}:{target}")


def _forecast(
    ctx: Ctx, target: Target, rng: random.Random, by: date | None = None
) -> schemas.ForecastOut:
    counts, _ = history(target.ctx)
    done = sum(counts)
    out = schemas.ForecastOut(
        target=target.name,
        remaining=len(target.open),
        enough_history=done >= MIN_DONE,
        history_start=ctx.today - timedelta(days=HISTORY_DAYS),
        history_end=ctx.today - timedelta(days=1),
        history=counts,
        history_done=done,
        by=by,
    )
    if not out.enough_history or not target.open:
        if by and not target.open:
            out.by_count = 0
        return out
    sim = simulate(counts, len(target.open), ctx.today, rng, by=by)
    out.p50, out.p85, out.p95 = sim.p50, sim.p85, sim.p95
    out.beyond_horizon, out.by_count, out.runs = sim.beyond_horizon, sim.by_count, sim.runs
    return out


async def _context(db, principal, project_ref, board, tag, tz) -> Ctx:
    """The analytics context; it also checks that the caller is a project admin (REQ-TT-021-09)."""
    filters = analytics._filters(30, board, tag, tz)
    return await analytics._context(db, principal, project_ref, filters)


async def forecast(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    *,
    target: str | None = None,
    by: str | None = None,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    rng: random.Random | None = None,
) -> schemas.ForecastOut:
    ctx = await _context(db, principal, project_ref, board, tag, tz)
    chosen = await _target(db, ctx, target)
    when = None
    if by:
        try:
            when = date.fromisoformat(by)
        except ValueError as exc:
            raise Invalid(f"by must be a date like 2026-12-01, not {by!r}") from exc
        if when <= ctx.today:
            raise Invalid("by must be a date after today")
    return _forecast(ctx, chosen, rng or _rng(ctx, chosen.name), when)


async def milestone_forecasts(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    *,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
) -> list[schemas.MilestoneForecastOut]:
    """The 85 % date of every milestone against its target (REQ-TT-021-06); filters do not apply."""
    ctx = await _context(db, principal, project_ref, board, tag, tz)
    rows = []
    for m in await analytics._milestones(db, ctx):
        target = await _target(db, ctx, f"milestone:{m.id}")
        f = _forecast(ctx, target, _rng(ctx, target.name))
        has_forecast = f.remaining > 0 and f.enough_history
        rows.append(
            schemas.MilestoneForecastOut(
                milestone_id=m.id,
                name=m.name,
                target_date=m.target_date,
                remaining=f.remaining,
                enough_history=f.enough_history,
                p85=f.p85,
                beyond_horizon=f.beyond_horizon,
                late=(f.p85 is None or f.p85 > m.target_date)
                if has_forecast
                else (False if f.remaining == 0 else None),
            )
        )
    return rows


async def drill(db: AsyncSession, ctx: Ctx, kpi: str, target: str | None) -> list[Item]:
    """The tasks behind `remaining` and `history_done` (REQ-TT-021-08)."""
    chosen = await _target(db, ctx, target)
    if kpi == "forecast_remaining":
        return [Item(t, t.created_at) for t in sorted(chosen.open, key=lambda t: t.created_at)]
    return history(chosen.ctx)[1]
