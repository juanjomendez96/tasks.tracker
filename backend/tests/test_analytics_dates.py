"""TT-017: completed work, dates and milestones on the Analytics page (built on TT-009)."""
# ruff: noqa: F811  (the fixtures are imported from test_analytics)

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
    query = "&".join(f"{k}={v}" for k, v in {"kpi": kpi, **params}.items())
    r = await client.get(DRILL.format(id=project["id"]) + "?" + query)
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
