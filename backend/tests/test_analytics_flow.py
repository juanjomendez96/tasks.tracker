"""TT-018: flow analytics (time in column, review, rework, cumulative flow, scatter, age)."""
# ruff: noqa: F811  (the fixtures are imported from test_analytics)

from urllib.parse import urlencode

from tests.test_analytics import (  # noqa: F401  (fixtures)
    NOW,
    _now,
    project,
    seed,
    team,
)

FLOW = "/api/projects/{id}/analytics/flow"
DRILL = "/api/projects/{id}/analytics/tasks"
GONE = 987654  # the id of a column that no longer exists


async def flow(client, project, **params):
    r = await client.get(FLOW.format(id=project["id"]) + "?" + urlencode(params))
    assert r.status_code == 200, r.text
    return r.json()


async def drill(client, project, kpi, **params):
    r = await client.get(DRILL.format(id=project["id"]) + "?" + urlencode({"kpi": kpi, **params}))
    assert r.status_code == 200, r.text
    return r.json()


def by_name(data):
    return {c["name"]: c for c in data["columns"]}


async def to_gone(seed, task, when):
    await seed.log(task, "moved", when, payload={"from": task.column_id, "to": GONE})
    task.column_id = GONE


async def from_gone(seed, task, column, when):
    target = seed.columns[column]
    await seed.log(task, "moved", when, payload={"from": GONE, "to": target.id})
    task.column_id = target.id


async def two_finished(seed):
    """Task a bounces between In Progress and Review and is reopened after its first done entry;
    task b goes straight from Backlog to Review to Done."""
    a = await seed.task("2026-10-01T09:00:00")
    await seed.move(a, "Todo", "2026-10-08T09:00:00")
    await seed.move(a, "In Progress", "2026-10-10T09:00:00")
    await seed.move(a, "Review", "2026-10-12T09:00:00")
    await seed.move(a, "In Progress", "2026-10-13T09:00:00")
    await seed.move(a, "Review", "2026-10-14T09:00:00")
    await seed.done(a, "2026-10-15T09:00:00")
    await seed.move(a, "Todo", "2026-10-20T09:00:00")  # after its first done entry: not counted
    await seed.done(a, "2026-10-22T09:00:00")
    b = await seed.task("2026-10-05T09:00:00")
    await seed.move(b, "Review", "2026-10-09T09:00:00")
    await seed.done(b, "2026-10-19T09:00:00")
    return a, b


async def test_time_in_each_column(client, project, seed):
    """TEST-TT-018-01 verifies REQ-TT-018-01: visits summed per task, done time after the first
    done entry left out, columns in board order and a deleted column last."""
    await two_finished(seed)
    c = await seed.task("2026-10-02T09:00:00")
    await to_gone(seed, c, "2026-10-03T09:00:00")
    await from_gone(seed, c, "Done", "2026-10-08T09:00:00")
    await seed.save()

    data = await flow(client, project)
    names = [col["name"] for col in data["columns"]]
    assert names == ["Backlog", "Todo", "In Progress", "Review", "Done", "deleted column"]
    cols = by_name(data)
    assert (cols["Backlog"]["median_days"], cols["Backlog"]["count"]) == (4.0, 3)  # 7, 4, 1
    assert (cols["Todo"]["median_days"], cols["Todo"]["count"]) == (2.0, 1)  # not 2 + 2
    assert cols["In Progress"]["median_days"] == 3.0  # two visits: 2 + 1
    assert cols["Review"] == {**cols["Review"], "median_days": 6.0, "p85_days": 8.8, "count": 2}
    assert (cols["Done"]["median_days"], cols["Done"]["count"]) == (None, 0)
    assert cols["deleted column"]["median_days"] == 5.0
    assert cols["deleted column"]["board_id"] is None


async def test_waiting_now(client, project, seed):
    """TEST-TT-018-02 verifies REQ-TT-018-02: the current visit, from the last move in or creation."""
    d = await seed.task("2026-10-20T09:00:00")
    await seed.move(d, "Review", "2026-10-22T09:00:00")
    await seed.move(d, "Todo", "2026-10-25T09:00:00")
    await seed.task("2026-11-01T09:00:00")  # never moved: since its creation
    done = await seed.task("2026-10-20T09:00:00")
    await seed.done(done, "2026-10-21T09:00:00")  # not open: not waiting
    await seed.save()

    cols = by_name(await flow(client, project))
    assert (cols["Todo"]["waiting"], cols["Backlog"]["waiting"], cols["Done"]["waiting"]) == (
        1,
        1,
        0,
    )
    rows = await drill(client, project, "waiting_now", column=seed.columns["Todo"].id)
    assert [(r["title"], r["days"]) for r in rows] == [("task 1", 10.1)]
    rows = await drill(client, project, "waiting_now", column=seed.columns["Backlog"].id)
    assert [(r["title"], r["days"]) for r in rows] == [("task 2", 3.1)]


async def test_time_in_column_drill(client, project, seed):
    """TEST-TT-018-03 verifies REQ-TT-018-03: the list behind a column, with days, as long as the count."""
    await two_finished(seed)
    await seed.save()
    review = seed.columns["Review"].id
    count = by_name(await flow(client, project))["Review"]["count"]
    rows = await drill(client, project, "time_in_column", column=review)
    assert len(rows) == count == 2
    assert sorted((r["title"], r["days"]) for r in rows) == [("task 1", 2.0), ("task 2", 10.0)]
    assert all(r["column_name"] == "Review" for r in rows)


async def test_review_column_default_and_choice(client, project, seed):
    """TEST-TT-018-04 verifies REQ-TT-018-04: "Review" by name (trimmed, any case), a picked column,
    no number without one, and 422 for a column of another project."""
    review, todo = seed.columns["Review"], seed.columns["Todo"]
    data = await flow(client, project)
    assert (data["review_column_id"], data["review_column_name"]) == (review.id, "Review")

    r = await client.patch(f"/api/columns/{review.id}", json={"name": "  rEvIeW "})
    assert r.status_code == 200, r.text
    assert (await flow(client, project))["review_column_id"] == review.id

    assert (await flow(client, project, review=todo.id))["review_column_id"] == todo.id

    r = await client.patch(f"/api/columns/{review.id}", json={"name": "QA"})
    assert r.status_code == 200, r.text
    data = await flow(client, project)
    assert (data["review_column_id"], data["reviewed"]) == (None, None)

    bad = await client.get(FLOW.format(id=project["id"]) + f"?review={GONE}")
    assert bad.status_code == 422
    bad = await client.get(DRILL.format(id=project["id"]) + f"?kpi=reviewed&review={GONE}")
    assert bad.status_code == 422


async def test_reviewed(client, project, seed):
    """TEST-TT-018-05 verifies REQ-TT-018-05: the sample tasks that spent time in review."""
    await two_finished(seed)
    skipped = await seed.task("2026-10-06T09:00:00")
    await seed.done(skipped, "2026-10-07T09:00:00")  # never in review
    await seed.save()
    reviewed = (await flow(client, project))["reviewed"]
    assert reviewed == {"median_days": 6.0, "p85_days": 8.8, "count": 2}
    rows = await drill(client, project, "reviewed")
    assert len(rows) == reviewed["count"]
    assert sorted(r["days"] for r in rows) == [2.0, 10.0]


async def test_sent_back_and_rework_rate(client, project, seed, db):
    """TEST-TT-018-06 verifies REQ-TT-018-06: same board and lower position only; moves across
    boards or with a deleted column do not count; no rate without done tasks."""
    from sqlalchemy import select

    from app.models import Board, Column

    empty = (await flow(client, project))["sent_back"]
    assert empty == {"tasks": 0, "moves": 0, "done": 0, "rate": None}

    a, _ = await two_finished(seed)  # Review -> In Progress (10-13) and Done -> Todo (10-20)
    r = await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Ops"})
    assert r.status_code == 201, r.text
    ops = await db.scalar(select(Board).where(Board.slug == "ops"))
    ops_backlog = await db.scalar(
        select(Column).where(Column.board_id == ops.id).order_by(Column.position)
    )
    across = await seed.task("2026-10-06T09:00:00", column="Review")
    await seed.move(across, ops_backlog, "2026-10-16T09:00:00")  # another board: not backward
    gone = await seed.task("2026-10-06T09:00:00", column="Review")
    await to_gone(seed, gone, "2026-10-16T09:00:00")
    await from_gone(seed, gone, "Backlog", "2026-10-17T09:00:00")  # deleted column: ignored
    early = await seed.task("2026-09-01T09:00:00", column="Review")
    await seed.move(early, "Todo", "2026-09-10T09:00:00")  # before the period
    await seed.save()

    sent = (await flow(client, project))["sent_back"]
    assert sent == {"tasks": 1, "moves": 2, "done": 2, "rate": 50.0}
    rows = await drill(client, project, "sent_back")
    assert [(r["title"], r["from_column"], r["to_column"]) for r in rows] == [
        (a.title, "Review", "In Progress"),
        (a.title, "Done", "Todo"),
    ]


async def test_cumulative_flow(client, project, seed, db):
    """TEST-TT-018-07 verifies REQ-TT-018-07: tasks per column at each day's end, the last point
    equal to today's tasks, deleted tasks left out, done columns first, weekly for 180 and 365."""
    await two_finished(seed)
    d = await seed.task("2026-10-20T09:00:00")
    await seed.move(d, "Todo", "2026-10-25T09:00:00")
    gone = await seed.task("2026-10-10T09:00:00")
    await seed.save()
    await db.delete(gone)
    await db.commit()

    data = (await flow(client, project))["cumulative_flow"]
    names = [c["name"] for c in data["columns"]]
    assert names[0] == "Done" and set(names) == {"Done", "Backlog", "Todo", "In Progress", "Review"}
    days = [p["day"] for p in data["points"]]
    assert (len(days), days[0], days[-1]) == (30, "2026-10-06", "2026-11-04")

    def on(day):
        point = next(p for p in data["points"] if p["day"] == day)
        return dict(zip(names, point["counts"], strict=True))

    assert on("2026-10-12")["Review"] == 2 and on("2026-10-12")["Backlog"] == 0  # a and b
    assert on("2026-10-12")["In Progress"] == 0
    assert on("2026-11-04") == {"Done": 2, "Backlog": 0, "Todo": 1, "In Progress": 0, "Review": 0}
    assert sum(on("2026-10-10").values()) == 2  # the deleted task is never counted

    weekly = (await flow(client, project, period=180))["cumulative_flow"]["points"]
    assert len(weekly) == 27
    assert (
        weekly[0]["day"] == "2026-05-10" and weekly[-1]["day"] == "2026-11-04"
    )  # Sundays, then today


async def test_cycle_time_scatter(client, project, seed):
    """TEST-TT-018-08 verifies REQ-TT-018-08: the dots are the cycle_time drill, the lines its tile."""
    await two_finished(seed)
    await seed.task("2026-10-06T09:00:00", column="Done")  # created done: not in the cycle sample
    await seed.save()
    scatter = (await flow(client, project))["cycle_scatter"]
    tile = (await client.get(f"/api/projects/{project['id']}/analytics")).json()["cycle_time"]
    behind = await drill(client, project, "cycle_time")
    assert sorted(p["task_id"] for p in scatter["points"]) == sorted(r["task_id"] for r in behind)
    assert sorted(p["days"] for p in scatter["points"]) == [7.0, 10.0]
    assert (scatter["median_days"], scatter["p85_days"]) == (tile["median_days"], tile["p85_days"])


async def test_age_of_open_work(client, project, seed):
    """TEST-TT-018-09 verifies REQ-TT-018-09: four buckets that add up to the open tasks."""
    for created in ("2026-11-02T09:00:00", "2026-10-20T09:00:00", "2026-09-15T09:00:00"):
        await seed.task(created)
    await seed.task("2026-07-01T09:00:00", column="Todo")
    finished = await seed.task("2026-10-20T09:00:00")
    await seed.done(finished, "2026-10-21T09:00:00")
    await seed.save()
    data = await flow(client, project)
    assert [(g["key"], g["count"]) for g in data["age"]] == [
        ("0-7", 1), ("8-30", 1), ("31-90", 1), ("90+", 1),
    ]  # fmt: skip
    assert sum(g["count"] for g in data["age"]) == data["open_total"] == 4
    rows = await drill(client, project, "age", bucket="31-90")
    assert [r["title"] for r in rows] == ["task 3"]
    bad = await client.get(DRILL.format(id=project["id"]) + "?kpi=age&bucket=1-5")
    assert bad.status_code == 422


async def test_only_project_admins_see_flow(client, project, team, anon):
    """TEST-TT-018-10 verifies REQ-TT-018-10, TEST-TT-036-05 verifies REQ-TT-036-05: 404 below
    admin as for strangers, for the summary and every flow drill."""
    where = [
        FLOW.format(id=project["id"]),
        *(
            DRILL.format(id=project["id"]) + f"?kpi={kpi}"
            for kpi in ("time_in_column", "waiting_now", "reviewed", "sent_back", "age")
        ),
    ]
    for link in where:
        link += "&bucket=0-7" if "kpi=age" in link else ""
        assert (await team["admin"].get(link)).status_code == 200, link
        for role in ("editor", "reviewer", "auditor", "app_auditor"):
            assert (await team[role].get(link)).status_code == 404, (role, link)
        assert (await team["outsider"].get(link)).status_code == 404, link
        assert (await anon.get(link)).status_code == 401, link
