"""TT-020: board comparison and subtask progress on the Analytics page (built on TT-009/017/018)."""
# ruff: noqa: F811  (the fixtures are imported from test_analytics)

from urllib.parse import urlencode

from sqlalchemy import select

from app.models import Board, Column, TaskLink
from tests.test_analytics import (  # noqa: F401  (fixtures)
    NOW,
    _now,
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


async def _board(client, db, project, name):
    r = await client.post(f"/api/projects/{project['id']}/boards", json={"name": name})
    assert r.status_code == 201, r.text
    board = await db.scalar(select(Board).where(Board.id == r.json()["id"]))
    cols = (await db.scalars(select(Column).where(Column.board_id == board.id))).all()
    return board, {c.name: c for c in cols}


async def _on(seed, created, column, **kw):
    """A task created straight in a column of another board (Seed.task only knows the first)."""
    task = await seed.task(created, **kw)
    task.column_id = column.id
    return task


async def _two_boards(client, db, project, seed):
    """Board 'Board' (from the project) and 'Ops', plus an empty 'Quiet' board."""
    ops, ops_cols = await _board(client, db, project, "Ops")
    await _board(client, db, project, "Quiet")
    ops_cols["In Progress"].wip_limit = 1

    a = await seed.task("2026-10-07T09:00:00", tags=["web"])
    await seed.move(a, "Review", "2026-10-10T09:00:00")
    await seed.move(a, "Todo", "2026-10-12T09:00:00")  # sent back on Board
    await seed.done(a, "2026-10-14T09:00:00")  # lead 7 days
    b = await seed.task("2026-10-01T09:00:00", column="In Progress", due="2026-10-30")  # overdue
    c = await seed.task("2026-10-02T09:00:00", column="Backlog", tags=["web"])
    seed.db.add(TaskLink(source_id=b.id, target_id=c.id, type="blocks"))  # c blocked by b
    old = await seed.task("2026-08-01T09:00:00")
    await seed.done(old, "2026-09-01T09:00:00")  # done before the window

    d = await _on(seed, "2026-10-05T09:00:00", ops_cols["In Progress"])
    await _on(seed, "2026-10-06T09:00:00", ops_cols["In Progress"], tags=["web"])
    f = await _on(seed, "2026-10-20T09:00:00", ops_cols["Backlog"])
    await seed.move(f, ops_cols["Done"], "2026-10-23T09:00:00")  # lead 3 days
    await seed.save()
    return ops, d


async def test_one_row_per_board(client, project, seed, db):
    """TEST-TT-020-01 verifies REQ-TT-020-01: board order, every column, zeros, filters."""
    await _two_boards(client, db, project, seed)
    rows = (await kpis(client, project))["boards"]
    assert [r["name"] for r in rows] == ["Board", "Ops", "Quiet"]
    board, ops, quiet = rows
    assert board["slug"] == "board"
    assert {k: board[k] for k in ("open", "done", "in_progress", "blocked", "overdue")} == {
        "open": 2, "done": 1, "in_progress": 1, "blocked": 1, "overdue": 1,
    }  # fmt: skip
    assert board["lead_median_days"] == 7.0 and board["lead_count"] == 1
    assert board["sent_back"] == 1 and board["rework_rate"] == 100.0
    assert board["wip_limit"] is None and board["columns_over_limit"] == 0
    assert ops["in_progress"] == 2 and ops["wip_limit"] == 1 and ops["columns_over_limit"] == 1
    assert ops["done"] == 1 and ops["lead_median_days"] == 3.0 and ops["rework_rate"] == 0.0
    assert quiet == {
        **quiet, "open": 0, "done": 0, "in_progress": 0, "blocked": 0, "overdue": 0,
        "lead_median_days": None, "lead_count": 0, "sent_back": 0, "rework_rate": None,
        "wip_limit": None, "columns_over_limit": 0,
    }  # fmt: skip

    web = {r["name"]: r for r in (await kpis(client, project, tag="web"))["boards"]}
    assert web["Board"]["open"] == 1 and web["Board"]["done"] == 1
    assert web["Ops"]["open"] == 1 and web["Ops"]["done"] == 0
    week = {r["name"]: r for r in (await kpis(client, project, period=7))["boards"]}
    assert week["Board"]["done"] == 0 and week["Ops"]["done"] == 0  # both done before 10-29
    assert (await kpis(client, project, board="ops"))["boards"] == []


async def test_rows_add_up_to_the_page(client, project, seed, db):
    """TEST-TT-020-02 verifies REQ-TT-020-02: open, done, blocked and overdue sum to the page."""
    await _two_boards(client, db, project, seed)
    for params in ({}, {"tag": "web"}, {"period": 90}):
        data = await kpis(client, project, **params)
        rows = data["boards"]
        assert sum(r["open"] for r in rows) == data["wip"]["total"], params
        assert sum(r["done"] for r in rows) == data["throughput"]["total"], params
        assert sum(r["blocked"] for r in rows) == data["blocked"]["count"], params
        assert sum(r["overdue"] for r in rows) == data["overdue"]["count"], params


async def test_every_table_number_opens_its_tasks(client, project, seed, db):
    """TEST-TT-020-03 verifies REQ-TT-020-03: each number = its drill-down with that board."""
    await _two_boards(client, db, project, seed)
    kinds = {
        "open": "wip",
        "done": "throughput",
        "in_progress": "in_progress",
        "blocked": "blocked",
        "overdue": "overdue",
        "lead_count": "lead_time",
        "sent_back": "sent_back",
    }
    for row in (await kpis(client, project))["boards"]:
        for field, kpi in kinds.items():
            rows = await drill(client, project, kpi, board=row["slug"])
            assert len(rows) == row[field], (row["name"], field)


async def test_subtask_progress(client, project, seed, db):
    """TEST-TT-020-05 verifies REQ-TT-020-05: parents decide the filters, subtasks count anywhere."""
    empty = (await kpis(client, project))["subtasks"]
    assert empty == {"parents": 0, "fully_done": 0, "share": None, "ready_to_close": 0}

    _ops, ops_cols = await _board(client, db, project, "Ops")
    done_parent = await seed.task("2026-01-01T09:00:00", tags=["web"])  # old: period never applies
    s1 = await seed.task("2026-01-02T09:00:00", column="Done")
    s2 = await _on(seed, "2026-01-02T09:00:00", ops_cols["Done"])  # on another board, untagged
    s1.parent_id = s2.parent_id = done_parent.id
    closed = await seed.task("2026-10-01T09:00:00", column="Done", tags=["web"])  # all done, closed
    s3 = await seed.task("2026-10-02T09:00:00", column="Done")
    s3.parent_id = closed.id
    busy = await seed.task("2026-10-01T09:00:00")
    s4 = await seed.task("2026-10-02T09:00:00", column="Done")
    s5 = await seed.task("2026-10-02T09:00:00", column="Todo")
    s4.parent_id = s5.parent_id = busy.id
    await seed.task("2026-10-03T09:00:00")  # no subtasks: not a parent
    await seed.save()

    data = (await kpis(client, project))["subtasks"]
    assert data == {"parents": 3, "fully_done": 2, "share": 66.7, "ready_to_close": 1}
    parents = {r["task_id"] for r in await drill(client, project, "parents")}
    assert parents == {done_parent.id, closed.id, busy.id}
    assert len(await drill(client, project, "subtasks_done")) == 2
    ready = await drill(client, project, "ready_to_close")
    assert [r["task_id"] for r in ready] == [done_parent.id]

    web = (await kpis(client, project, tag="web"))["subtasks"]
    assert web == {"parents": 2, "fully_done": 2, "share": 100.0, "ready_to_close": 1}
    assert (await kpis(client, project, period=7))["subtasks"] == data
    on_ops = (await kpis(client, project, board="ops"))["subtasks"]
    assert on_ops["parents"] == 0  # the parents sit on the first board
