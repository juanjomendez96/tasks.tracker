"""TT-021: forecasts of when open work is done (Monte Carlo on daily throughput)."""
# ruff: noqa: F811  (the fixtures are imported from test_analytics)

import random
import time
from datetime import date, timedelta
from urllib.parse import urlencode

from sqlalchemy import select

from app.models import Board, Column, Milestone
from app.services import forecast
from tests.test_analytics import (  # noqa: F401  (fixtures)
    NOW,
    _now,
    project,
    seed,
    team,
)

TODAY = NOW.date()  # 2026-11-04, UTC
FORECAST = "/api/projects/{id}/analytics/forecast"
MILESTONES = "/api/projects/{id}/analytics/forecast/milestones"
DRILL = "/api/projects/{id}/analytics/tasks"


async def get(client, project, path=FORECAST, **params):
    r = await client.get(path.format(id=project["id"]) + "?" + urlencode(params))
    assert r.status_code == 200, r.text
    return r.json()


def day(n: int) -> str:
    """The noon of `n` days before today, as the seed helpers want it."""
    return f"{TODAY - timedelta(days=n)}T12:00:00"


async def done_on(seed, days_ago, *, count=1, created_days_ago=60, **kw):
    """`count` tasks whose first done entry falls `days_ago` days before today."""
    made = []
    for _ in range(count):
        t = await seed.task(day(created_days_ago), **kw)
        await seed.done(t, day(days_ago))
        made.append(t)
    return made


async def open_tasks(seed, n, **kw):
    return [await seed.task(day(5), **kw) for _ in range(n)]


# --- Task 1: history and simulation -------------------------------------------------------------


def test_simulation_hand_checkable_case():
    """TEST-TT-021-03 verifies REQ-TT-021-03: one done task every day, 5 left -> today + 5 days."""
    out = forecast.simulate([1] * 42, 5, TODAY, random.Random(1))
    assert out.p50 == out.p85 == out.p95 == TODAY + timedelta(days=5)
    assert out.beyond_horizon is False


def test_simulation_is_repeatable_with_a_seed():
    """TEST-TT-021-03 verifies REQ-TT-021-03: the random source decides; same seed, same dates."""
    history = [0, 1, 3, 0, 2, 0, 0, 4] * 5 + [1, 0]
    a = forecast.simulate(history, 30, TODAY, random.Random("x"))
    b = forecast.simulate(history, 30, TODAY, random.Random("x"))
    assert (a.p50, a.p85, a.p95) == (b.p50, b.p85, b.p95)
    assert a.p50 <= a.p85 <= a.p95
    # the percentile is the earliest date reached by at least that share of runs
    finishes = sorted(a.finish_days)
    assert a.p85 == TODAY + timedelta(days=finishes[-(-85 * a.runs // 100) - 1])


def test_each_history_day_is_equally_likely():
    """TEST-TT-021-03 verifies REQ-TT-021-03: a day is drawn uniformly with replacement, on the
    fast byte path and on the fallback for values a byte cannot hold."""
    from collections import Counter

    for history in (list(range(42)), [300] + list(range(41))):
        draw = forecast._drawer(history, random.Random(7))
        counts = Counter(draw(42_000))
        assert sum(counts.values()) == 42_000
        assert set(counts) == set(history)
        assert all(800 < c < 1200 for c in counts.values()), counts  # about 1,000 each


def test_horizon_of_two_years():
    """TEST-TT-021-05 verifies REQ-TT-021-05: runs stop at day 730; later percentiles are null."""
    out = forecast.simulate([1] + [0] * 41, 100, TODAY, random.Random(2))
    assert out.p50 is None and out.p85 is None and out.p95 is None
    assert out.beyond_horizon is True
    assert all(d is None for d in out.finish_days)  # none of the runs finished within 730 days


def test_run_budget():
    """TEST-TT-021-10 verifies REQ-TT-021-10: runs x days <= 2,000,000, between 1,000 and 10,000."""
    assert forecast.runs_for([1] * 42, 5) == 10_000
    assert forecast.runs_for([1] * 42, 500) == 4_000  # 500 days expected
    assert forecast.runs_for([1] * 42, 5_000) == 2_739  # capped at 730 days
    assert forecast.runs_for([0] * 41 + [1], 100) == 2_739
    assert forecast.simulate([1] * 42, 500, TODAY, random.Random(3)).runs == 4_000


async def test_history_is_42_days_of_first_done_entries(client, project, seed, db):
    """TEST-TT-021-02 verifies REQ-TT-021-02: 42 local days before today, zeros kept, first
    entries only, today and older days left out."""
    [a] = await done_on(seed, 1)
    await done_on(seed, 1, count=2)
    await done_on(seed, 42)  # the oldest day of the window
    await done_on(seed, 43)  # one day too old
    await done_on(seed, 0)  # today: not in the history
    await seed.move(a, "Todo", day(1))  # done again later: still one count
    await seed.done(a, day(1))
    await seed.save()
    data = await get(client, project)
    assert len(data["history"]) == 42
    assert data["history_start"] == str(TODAY - timedelta(days=42))
    assert data["history_end"] == str(TODAY - timedelta(days=1))
    assert data["history"][-1] == 3 and data["history"][0] == 1
    assert sum(data["history"]) == data["history_done"] == 4


async def test_history_follows_the_filters_for_open_tasks(client, project, seed):
    """TEST-TT-021-02 verifies REQ-TT-021-02: the board and tag filters shape the open target."""
    await done_on(seed, 3, count=2, tags=["web"])
    await done_on(seed, 3, count=5)
    await seed.save()
    assert (await get(client, project))["history_done"] == 7
    assert (await get(client, project, tag="web"))["history_done"] == 2


# --- Task 2: the service, too little history, access ---------------------------------------------


async def test_forecast_of_open_tasks(client, project, seed):
    """TEST-TT-021-01 verifies REQ-TT-021-01: remaining open tasks and the three dates."""
    for d in range(1, 13):
        await done_on(seed, d)
    await open_tasks(seed, 6)
    await seed.save()
    data = await get(client, project)
    assert data["target"] == "open" and data["remaining"] == 6 and data["enough_history"]
    assert data["p50"] <= data["p85"] <= data["p95"]
    assert data["p50"] > str(TODAY)
    assert data["runs"] == 10_000
    again = await get(client, project)  # seeded by project, day and target: the same all day
    assert (again["p50"], again["p85"], again["p95"]) == (data["p50"], data["p85"], data["p95"])


async def test_nothing_left(client, project, seed):
    """TEST-TT-021-01 verifies REQ-TT-021-01: no open tasks -> remaining 0 and no dates."""
    for d in range(1, 13):
        await done_on(seed, d)
    await seed.save()
    data = await get(client, project)
    assert data["remaining"] == 0
    assert data["p50"] is None and data["p85"] is None and data["p95"] is None


async def test_too_little_history(client, project, seed):
    """TEST-TT-021-04 verifies REQ-TT-021-04: under 10 done tasks -> no dates, history still shown."""
    for d in range(1, 10):
        await done_on(seed, d)
    await open_tasks(seed, 3)
    await seed.save()
    data = await get(client, project)
    assert data["enough_history"] is False
    assert data["history_done"] == 9 and len(data["history"]) == 42
    assert data["p50"] is None and data["p85"] is None and data["p95"] is None
    assert data["remaining"] == 3


async def test_only_project_admins_get_forecasts(client, project, team):
    """TEST-TT-021-09 verifies REQ-TT-021-09, TEST-TT-036-05 verifies REQ-TT-036-05: 404 below
    admin as for strangers."""
    for path in (FORECAST, MILESTONES):
        target = path.format(id=project["id"])
        assert (await team["admin"].get(target)).status_code == 200
        for role in ("editor", "reviewer", "auditor", "app_auditor"):
            assert (await team[role].get(target)).status_code == 404, (path, role)
        assert (await team["outsider"].get(target)).status_code == 404


async def test_targets_are_validated(client, project):
    """TEST-TT-021-01 verifies REQ-TT-021-01: open or milestone:<id of this project>."""
    for bad in ("all", "milestone:", "milestone:999999", "milestone:x"):
        r = await client.get(FORECAST.format(id=project["id"]) + f"?target={bad}")
        assert r.status_code == 422, bad


# --- Task 3: milestones and "how many by" -------------------------------------------------------


async def test_milestone_forecast(client, project, seed, db):
    """TEST-TT-021-06 verifies REQ-TT-021-06: the whole project counts, whatever the filters; the
    85 % date against the target; a milestone with nothing open is done."""
    r = await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Ops"})
    assert r.status_code == 201, r.text
    ops = await db.scalar(select(Board).where(Board.slug == "ops"))
    ops_todo = await db.scalar(
        select(Column).where(Column.board_id == ops.id, Column.is_done.is_(False))
    )
    soon = Milestone(project_id=project["id"], name="v1", target_date=TODAY + timedelta(days=2))
    later = Milestone(project_id=project["id"], name="v2", target_date=TODAY + timedelta(days=400))
    finished = Milestone(project_id=project["id"], name="v0", target_date=TODAY)
    db.add_all([soon, later, finished])
    await db.flush()
    for d in range(1, 43):  # one done task a day, all on the first board, tagged web
        await done_on(seed, d, tags=["web"])
    for t in await open_tasks(seed, 3):
        t.milestone_id = soon.id
    other_board = await seed.task(day(5))
    await seed.move(other_board, ops_todo, day(4))
    other_board.milestone_id = soon.id
    for t in await open_tasks(seed, 2):
        t.milestone_id = later.id
    [closed] = await done_on(seed, 2)
    closed.milestone_id = finished.id
    await seed.save()

    rows = {m["name"]: m for m in await get(client, project, MILESTONES, tag="web")}
    assert rows["v1"]["remaining"] == 4  # every board, no tag filter
    assert rows["v1"]["p85"] == str(TODAY + timedelta(days=4))
    assert rows["v1"]["late"] is True
    assert rows["v2"]["remaining"] == 2 and rows["v2"]["late"] is False
    assert (
        rows["v0"]["remaining"] == 0 and rows["v0"]["p85"] is None and rows["v0"]["late"] is False
    )

    one = await get(client, project, target=f"milestone:{soon.id}", tag="web")
    assert one["remaining"] == 4 and one["p85"] == rows["v1"]["p85"]
    assert one["history_done"] == 43  # the whole project's history


async def test_how_many_by_a_date(client, project, seed):
    """TEST-TT-021-07 verifies REQ-TT-021-07: 15th percentile of run totals, capped; future only."""
    for d in range(1, 43):
        await done_on(seed, d)
    await open_tasks(seed, 5)
    await seed.save()
    data = await get(client, project, by=str(TODAY + timedelta(days=3)))
    assert data["by"] == str(TODAY + timedelta(days=3)) and data["by_count"] == 3
    capped = await get(client, project, by=str(TODAY + timedelta(days=30)))
    assert capped["by_count"] == 5
    for bad in (TODAY, TODAY - timedelta(days=1)):
        r = await client.get(FORECAST.format(id=project["id"]) + f"?by={bad}")
        assert r.status_code == 422


def test_how_many_by_uses_the_15th_percentile():
    """TEST-TT-021-07 verifies REQ-TT-021-07: 85 % of runs reach at least the number."""
    history = [0, 2] * 21
    out = forecast.simulate(history, 100, TODAY, random.Random(4), by=TODAY + timedelta(days=10))
    totals = sorted(out.by_totals)
    assert out.by_count == totals[-(-15 * out.runs // 100) - 1]
    assert sum(t >= out.by_count for t in out.by_totals) >= 0.85 * out.runs


# --- Task 4: what the numbers are made of --------------------------------------------------------


async def test_drill_downs_match_the_counts(client, project, seed, db):
    """TEST-TT-021-08 verifies REQ-TT-021-08: the lists behind remaining and history."""
    for d in range(1, 13):
        await done_on(seed, d)
    await open_tasks(seed, 4)
    m = Milestone(project_id=project["id"], name="v1", target_date=TODAY)
    db.add(m)
    await db.flush()
    for t in await open_tasks(seed, 2):
        t.milestone_id = m.id
    await seed.save()
    for target in ("open", f"milestone:{m.id}"):
        data = await get(client, project, target=target)
        base = DRILL.format(id=project["id"]) + "?"
        rows = await client.get(base + urlencode({"kpi": "forecast_remaining", "target": target}))
        assert rows.status_code == 200, rows.text
        assert len(rows.json()) == data["remaining"]
        hist = await client.get(base + urlencode({"kpi": "forecast_history", "target": target}))
        assert len(hist.json()) == data["history_done"] == 12
    assert date.fromisoformat(hist.json()[0]["at"][:10]) >= TODAY - timedelta(days=42)


async def test_forecast_lists_export_as_csv_for_their_target(client, project, seed, db):
    """TEST-TT-022-01 verifies REQ-TT-022-01 for the forecast lists (TT-021): the CSV holds the
    drill-down's rows for the chosen target."""
    for d in range(1, 13):
        await done_on(seed, d)
    await open_tasks(seed, 4)
    m = Milestone(project_id=project["id"], name="v1", target_date=TODAY)
    db.add(m)
    await db.flush()
    for t in await open_tasks(seed, 2):
        t.milestone_id = m.id
    await seed.save()
    base = f"/api/projects/{project['id']}/analytics/export.csv?"
    sizes = {}
    for kind in ("forecast_remaining", "forecast_history"):
        params = {"kind": kind, "target": f"milestone:{m.id}"}
        r = await client.get(base + urlencode(params))
        assert r.status_code == 200, (kind, r.text)
        keys = [line.split(",")[0] for line in r.text[1:].split("\r\n")[1:] if line]
        listed = await client.get(
            DRILL.format(id=project["id"])
            + "?"
            + urlencode({"kpi": kind, "target": params["target"]})
        )
        assert keys == [row["key"] for row in listed.json()], kind
        sizes[kind] = len(keys)
    assert sizes == {"forecast_remaining": 2, "forecast_history": 12}  # the milestone's, not all


# --- Task 6: timing ----------------------------------------------------------------------------


async def cpu_seconds(awaitable):
    """CPU time this process spends until `awaitable` is done, and its result (TT-050).

    The app runs in the test process (httpx ASGITransport), so this is the request's own work.
    Unlike the wall clock it does not grow while the process waits for a CPU that another xdist
    worker holds (CI: 4 workers on 2 vCPUs), nor while it waits for Postgres.
    """
    started = time.process_time()
    result = await awaitable
    return time.process_time() - started, result


async def test_cpu_seconds_counts_work_not_waiting():
    """TEST-TT-050-01 verifies REQ-TT-050-01: time spent waiting (for a CPU another pytest worker
    holds, or for Postgres) is not counted; the process's own work is."""
    import asyncio

    waited, _ = await cpu_seconds(asyncio.sleep(0.3))
    assert waited < 0.1

    async def busy():
        end = time.process_time() + 0.1
        while time.process_time() < end:
            pass
        return "done"

    worked, result = await cpu_seconds(busy())
    assert worked >= 0.05 and result == "done"


async def test_forecasts_answer_within_a_second_on_1000_tasks(client, project, seed, db):
    """TEST-TT-021-10 verifies REQ-TT-021-10 (server side): open-task and milestone forecasts on
    1,000 tasks with 9 moves each (about 10,000 activity rows) stay within a 3 s guard of CPU time
    (TEST-TT-050-01 verifies REQ-TT-050-01); the 1 s budget itself is checked by the browser timing
    test."""
    m = Milestone(project_id=project["id"], name="v1", target_date=TODAY + timedelta(days=30))
    db.add(m)
    await db.flush()
    for n in range(1000):
        t = await seed.task(day(60))
        for k in range(8):  # back and forth between Todo and Done, then left where it ends up
            await seed.move(
                t, "Todo" if k % 2 else "Done", day(40 - (n % 40) + 0) if k == 0 else day(1)
            )
        if n % 10:  # nine in ten end up open again
            await seed.move(t, "Todo", day(1))
            t.milestone_id = m.id if n % 3 == 0 else None
        else:
            await seed.done(t, day(1))
    await seed.save()
    # The api process never holds the test's 10,000 seeded objects: let them go, so a garbage
    # collection over them does not land inside the timed requests (it did on CI's runners).
    import gc

    db.expunge_all()
    gc.collect()
    # A regression guard, not the 1 s evidence: typical CI times are 0.1-0.4 s. It measures CPU
    # time, not the wall clock, which reached 4.8 s with 4 xdist workers on CI's 2 vCPUs (TT-050).
    # REQ-TT-021-10's 1 s is shown by the browser timing test (maintainer decision, 2026-11-03).
    for path, params in (
        (FORECAST, {}),
        (FORECAST, {"by": str(TODAY + timedelta(days=60))}),
        (MILESTONES, {}),
    ):
        started = time.perf_counter()
        took, _ = await cpu_seconds(get(client, project, path, **params))
        wall = time.perf_counter() - started
        print(
            f"forecast {path.rsplit('/', 1)[-1]} {params} took {took:.3f} s CPU, {wall:.3f} s wall"
        )
        assert took < 3.0, (path, params, took)
    rows = await get(client, project)
    assert rows["enough_history"] and rows["remaining"] == 900
