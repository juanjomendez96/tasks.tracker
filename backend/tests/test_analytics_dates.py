"""TT-017: completed work, dates and milestones on the Analytics page (built on TT-009)."""
# ruff: noqa: F811  (the fixtures are imported from test_analytics)

from datetime import date
from urllib.parse import urlencode

from app.models import Milestone
from tests.test_analytics import (  # noqa: F401  (fixtures)
    NOW,
    _now,
    at,
    kpis,
    project,
    seed,
    url,
)

DRILL = "/api/projects/{id}/analytics/tasks"


async def drill(client, project, kpi, **params):
    r = await client.get(DRILL.format(id=project["id"]) + "?" + urlencode({"kpi": kpi, **params}))
    assert r.status_code == 200, r.text
    return r.json()


async def test_periods_of_180_and_365_days(client, project):
    """TEST-TT-017-02 verifies REQ-TT-017-02: 180 and 365 accepted, others refused."""
    for period in (7, 30, 90, 180, 365):
        assert (await kpis(client, project, period=period))["period"] == period
    data = await kpis(client, project, period=365)
    assert data["throughput"]["weeks"][0]["week"] == "2025-11-03"  # the Monday of 2025-11-05
    for period in (60, 14, 366):
        assert (await client.get(url(project, period=period))).status_code == 422


async def test_completion_rate(client, project, seed):
    """TEST-TT-017-03 verifies REQ-TT-017-03: done entries ÷ created, one decimal; none without."""
    empty = (await kpis(client, project))["completion"]
    assert empty == {"rate": None, "done": 0, "created": 0}
    a = await seed.task("2026-10-07T09:00:00")
    await seed.done(a, "2026-10-14T09:00:00")
    await seed.task("2026-10-20T09:00:00")
    await seed.task("2026-10-21T09:00:00")
    old = await seed.task("2026-09-01T09:00:00")  # created before the window
    await seed.done(old, "2026-10-15T09:00:00")
    await seed.save()
    data = await kpis(client, project)
    assert data["completion"] == {"rate": 66.7, "done": 2, "created": 3}
    assert len(await drill(client, project, "throughput")) == 2
    assert len(await drill(client, project, "created")) == 3


async def test_done_by_board_tag_and_priority(client, project, seed, db):
    """TEST-TT-017-05 verifies REQ-TT-017-05 and REQ-TT-017-12: groups sum to throughput."""
    from sqlalchemy import select

    from app.models import Board, Column

    r = await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Ops"})
    assert r.status_code == 201, r.text
    ops = await db.scalar(select(Board).where(Board.slug == "ops"))
    ops_done = await db.scalar(
        select(Column).where(Column.board_id == ops.id, Column.is_done.is_(True))
    )
    a = await seed.task("2026-10-07T09:00:00", tags=["x", "y"])
    a.priority = "high"
    await seed.done(a, "2026-10-14T09:00:00")
    await seed.move(a, "Todo", "2026-10-15T09:00:00")
    await seed.done(a, "2026-10-20T09:00:00")  # done twice: two entries
    b = await seed.task("2026-10-07T09:00:00")
    b.priority = "low"
    await seed.move(b, ops_done, "2026-10-28T09:00:00")
    await seed.save()

    data = await kpis(client, project)
    by = data["done_by"]
    assert data["throughput"]["total"] == 3
    assert {g["key"]: g["count"] for g in by["board"]} == {"board:board": 2, "board:ops": 1}
    assert sum(g["count"] for g in by["board"]) == data["throughput"]["total"]
    assert {g["key"]: g["count"] for g in by["tag"]} == {"tag:x": 2, "tag:y": 2, "tag:": 1}
    assert [g["label"] for g in by["tag"] if g["key"] == "tag:"] == ["No tag"]
    assert [(g["key"], g["count"]) for g in by["priority"]] == [
        ("priority:low", 1),
        ("priority:medium", 0),
        ("priority:high", 2),
        ("priority:urgent", 0),
    ]
    for kind in ("board", "tag", "priority"):
        for g in by[kind]:
            rows = await drill(client, project, "done_by", group=g["key"])
            assert len(rows) == g["count"], g["key"]


async def test_lead_time_trend_per_week(client, project, seed):
    """TEST-TT-017-06 verifies REQ-TT-017-06 and REQ-TT-017-12: weekly p50/p85, none when empty."""
    c = await seed.task("2026-10-18T09:00:00")
    await seed.done(c, "2026-10-20T09:00:00")  # 2 days, week of 10-19
    d = await seed.task("2026-10-17T09:00:00")
    await seed.done(d, "2026-10-21T09:00:00")  # 4 days, same week
    e = await seed.task("2026-10-10T09:00:00")
    await seed.done(e, "2026-10-28T09:00:00")  # 18 days, week of 10-26
    await seed.move(e, "Todo", "2026-10-29T09:00:00")
    await seed.done(e, "2026-11-03T09:00:00")  # a second entry does not count again
    await seed.save()
    trend = {w["week"]: w for w in (await kpis(client, project))["lead_trend"]}
    assert list(trend) == ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02"]
    assert trend["2026-10-19"] == {
        "week": "2026-10-19", "median_days": 3.0, "p85_days": 3.7, "count": 2,
    }  # fmt: skip
    assert trend["2026-10-26"]["median_days"] == 18.0
    assert trend["2026-10-05"] == {
        "week": "2026-10-05", "median_days": None, "p85_days": None, "count": 0,
    }  # fmt: skip
    assert trend["2026-11-02"]["count"] == 0
    assert len(await drill(client, project, "lead_week", week="2026-10-19")) == 2


async def test_on_time_and_late_against_the_due_date(client, project, seed):
    """TEST-TT-017-04 verifies REQ-TT-017-04 and REQ-TT-017-12: local done date ≤ due date."""
    t1 = await seed.task("2026-10-07T09:00:00", due="2026-10-20")
    await seed.done(t1, "2026-10-20T23:00:00")  # on the due date in UTC, the next day in Madrid
    t2 = await seed.task("2026-10-07T09:00:00", due="2026-10-19")
    await seed.done(t2, "2026-10-20T09:00:00")  # a day late
    t3 = await seed.task("2026-10-07T09:00:00")
    await seed.done(t3, "2026-10-15T09:00:00")  # no due date
    t4 = await seed.task("2026-10-07T09:00:00", due="2026-10-30")
    await seed.done(t4, "2026-10-22T09:00:00")
    t5 = await seed.task("2026-09-01T09:00:00", due="2026-10-01")
    await seed.done(t5, "2026-09-30T09:00:00")  # first done before the window
    await seed.move(t5, "Todo", "2026-10-09T09:00:00")
    await seed.done(t5, "2026-10-10T09:00:00")
    await seed.save()

    data = await kpis(client, project)
    assert data["on_time"] == {"on_time": 2, "late": 1, "no_due_date": 1}
    assert len(await drill(client, project, "on_time")) == 2
    late = await drill(client, project, "late")
    assert [(r["key"], r["days"]) for r in late] == [(t2_key(t2), 1)]

    madrid = await kpis(client, project, tz="Europe/Madrid")
    assert madrid["on_time"] == {"on_time": 1, "late": 2, "no_due_date": 1}
    assert len(await drill(client, project, "late", tz="Europe/Madrid")) == 2


def t2_key(task):
    return f"ALP-{task.number:03d}"


async def test_planned_against_actual_days(client, project, seed):
    """TEST-TT-017-10 verifies REQ-TT-017-10 and REQ-TT-017-12: medians, longer, negative actual."""
    p1 = await seed.task("2026-10-07T09:00:00", due="2026-10-15")
    p1.start_date = date(2026, 10, 10)
    await seed.done(p1, "2026-10-20T09:00:00")  # planned 5, actual 10
    p2 = await seed.task("2026-10-07T09:00:00", due="2026-10-30")
    p2.start_date = date(2026, 10, 20)
    await seed.done(p2, "2026-10-18T09:00:00")  # planned 10, done before it started: -2
    p3 = await seed.task("2026-10-01T09:00:00", due="2026-10-05")
    p3.start_date = date(2026, 10, 1)
    await seed.done(p3, "2026-10-07T09:00:00")  # planned 4, actual 6
    no_start = await seed.task("2026-10-07T09:00:00", due="2026-10-09")
    await seed.done(no_start, "2026-10-09T09:00:00")  # not listed: no start date
    await seed.save()

    planned = (await kpis(client, project))["dates"]["planned"]
    assert planned == {
        "count": 3, "median_planned_days": 5.0, "median_actual_days": 6.0, "longer": 2,
    }  # fmt: skip
    rows = await drill(client, project, "planned")
    assert sorted((r["key"], r["days"]) for r in rows) == sorted(
        [(t2_key(p1), 5), (t2_key(p2), -12), (t2_key(p3), 2)]
    )


async def test_due_soon_overdue_by_age_and_no_due_date(client, project, seed):
    """TEST-TT-017-07 verifies REQ-TT-017-07, TEST-TT-017-08 REQ-TT-017-08, TEST-TT-017-09
    REQ-TT-017-09; all with REQ-TT-017-12."""
    empty = (await kpis(client, project))["dates"]
    assert empty["no_due_share"] is None and empty["due_soon_7"] == 0
    old = "2026-01-05T09:00:00"  # long before the window: the period does not apply
    for due in ("2026-11-04", "2026-11-10", "2026-11-11", "2026-11-17", "2026-11-18"):
        await seed.task(old, due=due)  # today, +6, +7, +13, +14
    for due in ("2026-11-03", "2026-10-28", "2026-10-27", "2026-10-05", "2026-10-04"):
        await seed.task(old, due=due)  # 1, 7, 8, 30 and 31 days late
    await seed.task(old)  # open, no due date
    finished = await seed.task(old, due="2026-11-05")
    await seed.done(finished, "2026-10-20T09:00:00")
    gone = await seed.task(old)
    await seed.done(gone, "2026-10-21T09:00:00")  # done and without a due date: not counted
    await seed.save()

    data = await kpis(client, project)
    dates = data["dates"]
    assert (dates["due_soon_7"], dates["due_soon_14"]) == (2, 4)
    assert [(g["key"], g["count"]) for g in dates["overdue_age"]] == [
        ("1-7", 2), ("8-30", 2), ("31+", 1),
    ]  # fmt: skip
    assert sum(g["count"] for g in dates["overdue_age"]) == data["overdue"]["count"]
    assert (dates["no_due"], dates["open_total"], dates["no_due_share"]) == (1, 11, 9.1)

    assert len(await drill(client, project, "due_soon")) == 2
    assert len(await drill(client, project, "due_soon", days=14)) == 4
    young = await drill(client, project, "overdue_age", bucket="1-7")
    assert sorted(r["days"] for r in young) == [1, 7]
    assert len(await drill(client, project, "overdue_age", bucket="8-30")) == 2
    assert len(await drill(client, project, "overdue_age", bucket="31+")) == 1
    assert len(await drill(client, project, "no_due")) == 1
    bad = f"/api/projects/{project['id']}/analytics/tasks?kpi=due_soon&days=10"
    assert (await client.get(bad)).status_code == 422


async def test_milestone_progress_and_at_risk(client, project, seed, db):
    """TEST-TT-017-11 verifies REQ-TT-017-11 and REQ-TT-017-12: order, at risk, filters."""

    async def milestone(name, target):
        m = Milestone(project_id=project["id"], name=name, target_date=date.fromisoformat(target))
        db.add(m)
        await db.flush()
        return m

    soon = await milestone("Soon", "2026-11-11")  # today + 7: at risk while open
    far = await milestone("Far", "2026-11-12")  # today + 8
    past = await milestone("Past", "2026-10-30")
    finished = await milestone("Finished", "2026-11-05")
    empty = await milestone("Empty", "2026-12-01")
    old = "2026-01-05T09:00:00"
    a = await seed.task(old, tags=["x"])
    a.milestone_id = soon.id
    b = await seed.task(old)
    b.milestone_id = soon.id
    await seed.done(b, "2026-02-01T09:00:00")  # done long before the window: still done
    c = await seed.task(old)
    c.milestone_id = far.id
    d = await seed.task(old)
    d.milestone_id = past.id
    e = await seed.task(old)
    e.milestone_id = finished.id
    await seed.done(e, "2026-10-20T09:00:00")
    await seed.save()

    rows = (await kpis(client, project))["milestones"]
    assert [(m["name"], m["done"], m["total"], m["at_risk"]) for m in rows] == [
        ("Past", 0, 1, True),
        ("Finished", 1, 1, False),
        ("Soon", 1, 2, True),
        ("Far", 0, 1, False),
        ("Empty", 0, 0, False),
    ]
    assert rows[2]["target_date"] == "2026-11-11" and rows[2]["milestone_id"] == soon.id
    for m in rows:
        listed = await drill(client, project, "milestone", milestone=m["milestone_id"])
        assert len(listed) == m["total"], m["name"]
    only_x = {m["name"]: m for m in (await kpis(client, project, tag="x"))["milestones"]}
    assert (only_x["Soon"]["done"], only_x["Soon"]["total"]) == (0, 1)
    assert only_x["Past"]["total"] == 0 and not only_x["Past"]["at_risk"]
    assert len(await drill(client, project, "milestone", milestone=soon.id, tag="x")) == 1
    _ = empty
