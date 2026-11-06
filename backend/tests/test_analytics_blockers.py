"""TT-019: how long tasks are blocked, blocked over time and top blockers (built on TT-009/017)."""
# ruff: noqa: F811  (the fixtures are imported from test_analytics)

from urllib.parse import urlencode

from sqlalchemy import delete, select

from app.models import ActivityLog, Board, Column, TaskLink
from tests.test_analytics import (  # noqa: F401  (fixtures)
    NOW,
    _now,
    at,
    kpis,
    project,
    seed,
    team,
)

BLOCKERS = "/api/projects/{id}/analytics/blockers"
DRILL = "/api/projects/{id}/analytics/tasks"


async def blockers(client, project, **params):
    r = await client.get(BLOCKERS.format(id=project["id"]) + "?" + urlencode(params))
    assert r.status_code == 200, r.text
    return r.json()


async def drill(client, project, kpi, **params):
    r = await client.get(DRILL.format(id=project["id"]) + "?" + urlencode({"kpi": kpi, **params}))
    assert r.status_code == 200, r.text
    return r.json()


async def link(seed, blocker, blocked, when, *, history=True):
    """`blocker` blocks `blocked` from `when` (stored once as blocks: blocker -> blocked)."""
    seed.db.add(
        TaskLink(source_id=blocker.id, target_id=blocked.id, type="blocks", created_at=at(when))
    )
    if history:
        await seed.log(blocked, "linked", when, payload={"other": blocker.id, "kind": "blocked_by"})
        await seed.log(blocker, "linked", when, payload={"other": blocked.id, "kind": "blocks"})


async def unlink(seed, blocker, blocked, when):
    await seed.db.execute(
        delete(TaskLink).where(TaskLink.source_id == blocker.id, TaskLink.target_id == blocked.id)
    )
    await seed.log(blocked, "unlinked", when, payload={"other": blocker.id})
    await seed.log(blocker, "unlinked", when, payload={"other": blocked.id})


async def remove(seed, task, when):
    """Delete a task the way the app records it: a `deleted` row that outlives the task."""
    await seed.log(task, "deleted", when, payload={"project_id": seed.project["id"]})
    await seed.db.delete(task)


def days_by_title(rows):
    return {r["title"]: r["blocked_days"] for r in rows}


async def test_blocked_intervals_from_history(client, project, seed):
    """TEST-TT-019-01 verifies REQ-TT-019-01: reopened, deleted, no history, relink, overlap."""
    # a blocker done, then reopened, blocks again while the link exists
    t1, b1 = (
        await seed.task("2026-10-01T00:00:00", title="T1"),
        await seed.task("2026-10-01T00:00:00", title="B1"),
    )
    await link(seed, b1, t1, "2026-10-10T00:00:00")
    await seed.done(b1, "2026-10-12T00:00:00")
    await seed.move(b1, "Todo", "2026-10-14T00:00:00")
    await seed.done(t1, "2026-10-20T00:00:00")  # 2 + 6 days
    # a deleted blocker ends the interval at its `deleted` row
    t2, b2 = (
        await seed.task("2026-10-01T00:00:00", title="T2"),
        await seed.task("2026-10-01T00:00:00", title="B2"),
    )
    await link(seed, b2, t2, "2026-10-10T00:00:00")
    await remove(seed, b2, "2026-10-13T00:00:00")
    await seed.done(t2, "2026-10-20T00:00:00")  # 3 days
    # a link made before history was kept starts at its created_at
    t3, b3 = (
        await seed.task("2026-10-01T00:00:00", title="T3"),
        await seed.task("2026-10-01T00:00:00", title="B3"),
    )
    await link(seed, b3, t3, "2026-10-15T00:00:00", history=False)
    await seed.done(t3, "2026-10-20T00:00:00")  # 5 days
    # unlink ends it, a later link starts a new one
    t4, b4 = (
        await seed.task("2026-10-01T00:00:00", title="T4"),
        await seed.task("2026-10-01T00:00:00", title="B4"),
    )
    await link(seed, b4, t4, "2026-10-08T00:00:00")
    await unlink(seed, b4, t4, "2026-10-10T00:00:00")
    await link(seed, b4, t4, "2026-10-12T00:00:00")
    await seed.done(t4, "2026-10-14T00:00:00")  # 2 + 2 days
    # two blockers at once count each day once
    t5 = await seed.task("2026-10-01T00:00:00", title="T5")
    b5a = await seed.task("2026-10-01T00:00:00", title="B5a")
    b5b = await seed.task("2026-10-01T00:00:00", title="B5b")
    await link(seed, b5a, t5, "2026-10-08T00:00:00")
    await link(seed, b5b, t5, "2026-10-09T00:00:00")
    await seed.done(t5, "2026-10-12T00:00:00")  # 4 days, not 7
    await seed.save()

    got = days_by_title(await drill(client, project, "blocked_time"))
    assert got == {"T1": 8.0, "T2": 3.0, "T3": 5.0, "T4": 4.0, "T5": 4.0}


async def test_blockers_on_other_boards_and_without_the_tag(client, project, seed, db):
    """TEST-TT-019-02 verifies REQ-TT-019-02: filters apply to the blocked task only."""
    r = await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Ops"})
    assert r.status_code == 201, r.text
    ops = await db.scalar(select(Board).where(Board.slug == "ops"))
    ops_todo = await db.scalar(
        select(Column).where(Column.board_id == ops.id, Column.is_done.is_(False))
    )
    blocked = await seed.task("2026-10-01T00:00:00", title="Tagged", tags=["x"])
    elsewhere = await seed.task("2026-10-01T00:00:00", title="Elsewhere")
    await seed.move(elsewhere, ops_todo, "2026-10-02T00:00:00")
    await link(seed, elsewhere, blocked, "2026-10-10T00:00:00")
    await seed.done(blocked, "2026-10-13T00:00:00")
    still = await seed.task("2026-10-01T00:00:00", title="Still blocked", tags=["x"])
    await link(seed, elsewhere, still, "2026-10-20T00:00:00")
    await seed.save()

    for params in ({"tag": "x"}, {"board": "board"}, {"tag": "x", "board": "board"}):
        assert days_by_title(await drill(client, project, "blocked_time", **params)) == {
            "Tagged": 3.0
        }
        data = await blockers(client, project, **params)
        assert data["weeks"][-1]["count"] == 1
        assert (
            data["weeks"][-1]["count"]
            == (await kpis(client, project, **params))["blocked"]["count"]
        )


async def test_time_spent_blocked_median_and_share(client, project, seed):
    """TEST-TT-019-03 verifies REQ-TT-019-03: median over the sample, share ever blocked."""
    empty = await blockers(client, project)
    assert empty["sample"] == 0
    assert empty["median_blocked_days"] is None and empty["share_blocked"] is None
    a, b = (
        await seed.task("2026-10-01T00:00:00", title="A"),
        await seed.task("2026-10-01T00:00:00", title="B"),
    )
    await link(seed, b, a, "2026-10-10T00:00:00")
    await seed.done(a, "2026-10-14T00:00:00")  # blocked 4 days
    c = await seed.task("2026-10-01T00:00:00", title="C")
    await seed.done(c, "2026-10-15T00:00:00")  # never blocked
    d = await seed.task("2026-10-01T00:00:00", title="D")
    await seed.done(d, "2026-10-16T00:00:00")  # never blocked
    early = await seed.task("2026-09-01T00:00:00", title="Early")
    await seed.done(early, "2026-09-10T00:00:00")  # first done before the period: not sampled
    await seed.save()

    data = await blockers(client, project)
    assert data["sample"] == 3  # A, C and D (B is still open)
    assert data["blocked_count"] == 1
    assert data["median_blocked_days"] == 0.0
    assert data["share_blocked"] == 33.3
    rows = await drill(client, project, "blocked_time")
    assert days_by_title(rows) == {"A": 4.0}


async def test_blocked_over_time_ends_at_the_blocked_tile(client, project, seed):
    """TEST-TT-019-04 verifies REQ-TT-019-04: open tasks blocked at the end of each week."""
    t, b = (
        await seed.task("2026-10-01T00:00:00", title="T"),
        await seed.task("2026-10-01T00:00:00", title="B"),
    )
    await link(seed, b, t, "2026-10-14T00:00:00")
    gone = await seed.task("2026-10-01T00:00:00", title="Gone")
    b2 = await seed.task("2026-10-01T00:00:00", title="B2")
    await link(seed, b2, gone, "2026-10-14T00:00:00")
    await seed.done(gone, "2026-10-22T00:00:00")  # done in the week of 10-19: not counted then
    await seed.save()

    data = await blockers(client, project)
    weeks = {w["week"]: w["count"] for w in data["weeks"]}
    assert weeks == {
        "2026-10-05": 0,
        "2026-10-12": 2,
        "2026-10-19": 1,
        "2026-10-26": 1,
        "2026-11-02": 1,
    }
    assert data["weeks"][-1]["count"] == (await kpis(client, project))["blocked"]["count"]
    rows = await drill(client, project, "blocked_week", week="2026-10-12")
    assert sorted(r["title"] for r in rows) == ["Gone", "T"]


async def test_top_blockers_order(client, project, seed):
    """TEST-TT-019-05 verifies REQ-TT-019-05: by how many they block, then the longest interval."""
    many = await seed.task("2026-10-01T00:00:00", title="Many")
    for i in range(2):
        t = await seed.task("2026-10-01T00:00:00", title=f"M{i}")
        await link(seed, many, t, "2026-11-01T00:00:00")
    recent = await seed.task("2026-10-01T00:00:00", title="Recent")
    await link(seed, recent, await seed.task("2026-10-01T00:00:00"), "2026-11-03T00:00:00")
    old = await seed.task("2026-10-01T00:00:00", title="Old")
    await link(seed, old, await seed.task("2026-10-01T00:00:00"), "2026-10-20T00:00:00")
    finished = await seed.task("2026-10-01T00:00:00", title="Finished")  # done: blocks no one
    await link(seed, finished, await seed.task("2026-10-01T00:00:00"), "2026-10-20T00:00:00")
    await seed.done(finished, "2026-10-25T00:00:00")
    await seed.save()

    data = await blockers(client, project)
    assert [(r["title"], r["blocks"]) for r in data["top"]] == [
        ("Many", 2),
        ("Old", 1),
        ("Recent", 1),
    ]
    old_row = next(r for r in data["top"] if r["title"] == "Old")
    assert old_row["longest_days"] == 15.5  # 2026-10-20 to now (11-04 noon)
    assert old_row["board_name"] == "Board"


async def test_numbers_match_their_lists(client, project, seed):
    """TEST-TT-019-06 verifies REQ-TT-019-06: blocked_time, blocked_week and top_blockers."""
    for n in range(3):
        t, b = await seed.task("2026-10-01T00:00:00"), await seed.task("2026-10-01T00:00:00")
        await link(seed, b, t, f"2026-10-1{n}T00:00:00")
        if n:
            await seed.done(t, "2026-10-20T00:00:00")
    await seed.save()

    data = await blockers(client, project)
    assert len(await drill(client, project, "blocked_time")) == data["blocked_count"] == 2
    for w in data["weeks"]:
        rows = await drill(client, project, "blocked_week", week=w["week"])
        assert len(rows) == w["count"], w
    assert len(await drill(client, project, "top_blockers")) == data["top_total"] == 1


async def test_only_project_admins_see_blockers(client, project, team, make_user, as_user):
    """TEST-TT-019-07 verifies REQ-TT-019-07, TEST-TT-036-05 verifies REQ-TT-036-05: 404 for
    strangers and below project admin."""
    path = BLOCKERS.format(id=project["id"])
    drill_path = DRILL.format(id=project["id"]) + "?kpi=top_blockers"
    assert (await team["admin"].get(path)).status_code == 200
    for role in ("editor", "reviewer", "auditor", "app_auditor"):
        assert (await team[role].get(path)).status_code == 404, role
        assert (await team[role].get(drill_path)).status_code == 404, role
    assert (await team["outsider"].get(path)).status_code == 404
    assert (await team["outsider"].get(drill_path)).status_code == 404


async def test_rows_of_activity_are_never_written(client, project, seed, db):
    """Reading the blockers summary changes nothing (it is computed from history)."""
    before = await db.scalar(select(ActivityLog.id).order_by(ActivityLog.id.desc()).limit(1))
    await blockers(client, project)
    after = await db.scalar(select(ActivityLog.id).order_by(ActivityLog.id.desc()).limit(1))
    assert before == after
    assert NOW  # the frozen clock is in use


async def test_blockers_lists_export_as_csv_with_the_days_blocked(client, project, seed):
    """TEST-TT-022-01 verifies REQ-TT-022-01 for the Blockers tab's lists (TT-019): the CSV holds
    the drill-down's rows, and its days column is the days blocked."""
    import csv
    import io

    a, b = (
        await seed.task("2026-10-01T00:00:00", title="A"),
        await seed.task("2026-10-01T00:00:00", title="B"),
    )
    await link(seed, b, a, "2026-10-10T00:00:00")
    await seed.done(a, "2026-10-14T00:00:00")  # blocked 4 days
    c = await seed.task("2026-10-01T00:00:00", title="C")
    await link(seed, c, b, "2026-10-20T00:00:00")  # C blocks B now
    await seed.save()
    for kind in ("blocked_time", "top_blockers"):
        r = await client.get(
            f"/api/projects/{project['id']}/analytics/export.csv", params={"kind": kind}
        )
        assert r.status_code == 200, (kind, r.text)
        rows = list(csv.DictReader(io.StringIO(r.text[1:], newline="")))
        listed = await drill(client, project, kind)
        assert [row["key"] for row in rows] == [d["key"] for d in listed], kind
        assert [float(row["days"]) for row in rows] == [d["blocked_days"] for d in listed], kind
    assert len(listed) == 1
