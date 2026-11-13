"""Slice 3 of the roadmap (TT-010): the service and API behind the Roadmap tab."""

import time
from datetime import UTC, date, datetime

import pytest
from sqlalchemy import event, select

from app.db import engine
from app.models import Board, Column, Idea, Milestone, Task, TaskLink
from app.services import events
from tests.test_permissions import team  # noqa: F401  (a project with a member of every role)

# A Wednesday, noon UTC.
NOW = datetime(2026, 11, 4, 12, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def _now(frozen_clock):
    frozen_clock.value = NOW


def at(text: str) -> datetime:
    return datetime.fromisoformat(text).replace(tzinfo=UTC)


class Seed:
    """Tasks with fixed creation times (the app's own writes use the real clock)."""

    def __init__(self, db, project):
        self.db, self.project, self.number = db, project, 0

    async def columns(self, board_slug="board"):
        rows = await self.db.execute(
            select(Column)
            .join(Board, Column.board_id == Board.id)
            .where(Board.project_id == self.project["id"], Board.slug == board_slug)
        )
        return {c.name: c for c in rows.scalars()}

    async def task(
        self, title="t", column="Todo", *, board="board", start=None, due=None, created="2026-11-01T09:00:00",
        priority="medium", tags=(), parent=None, milestone=None, position=None,
    ):  # fmt: skip
        self.number += 1
        col = (await self.columns(board))[column]
        row = Task(
            project_id=self.project["id"],
            number=self.number,
            column_id=col.id,
            title=title,
            created_at=at(created),
            start_date=date.fromisoformat(start) if start else None,
            due_date=date.fromisoformat(due) if due else None,
            priority=priority,
            tags=list(tags),
            parent_id=parent.id if parent else None,
            milestone_id=milestone.id if milestone else None,
            position=float(position if position is not None else self.number),
        )
        self.db.add(row)
        await self.db.flush()
        return row

    async def block(self, blocker, blocked):
        self.db.add(TaskLink(source_id=blocker.id, target_id=blocked.id, type="blocks"))
        await self.db.flush()

    async def milestone(self, name, target):
        row = Milestone(
            project_id=self.project["id"], name=name, target_date=date.fromisoformat(target)
        )
        self.db.add(row)
        await self.db.flush()
        return row

    async def idea(self, title, impact=None, effort=None, status="new", tags=()):
        row = Idea(
            project_id=self.project["id"], title=title, impact=impact, effort=effort,
            status=status, tags=list(tags),
        )  # fmt: skip
        self.db.add(row)
        await self.db.flush()
        return row

    async def save(self):
        await self.db.commit()


@pytest.fixture
async def project(client):
    r = await client.post("/api/projects", json={"name": "Alpha"})
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
async def seed(db, project):
    return Seed(db, project)


async def roadmap(client, project, **params):
    query = "&".join(f"{k}={v}" for k, v in params.items())
    r = await client.get(f"/api/projects/{project['id']}/roadmap" + (f"?{query}" if query else ""))
    assert r.status_code == 200, r.text
    return r.json()


def bars(data, lane=0):
    return data["lanes"][lane]["rows"]


def titles(data, lane=0):
    return [b["task"]["title"] for b in bars(data, lane)]


async def test_milestones_report_progress_and_lateness(client, project, seed):
    """TEST-TT-010-10 verifies REQ-TT-010-10: done/total, and late only while a task is open."""
    late = await seed.milestone("v0.1.0", "2026-11-03")  # yesterday
    fine = await seed.milestone("v0.2.0", "2026-11-03")
    future = await seed.milestone("v0.3.0", "2026-12-01")
    for _ in range(2):
        await seed.task(column="Done", milestone=late)
    for _ in range(3):
        await seed.task(column="Todo", milestone=late)
    await seed.task(column="Done", milestone=fine)
    await seed.task(column="Todo", milestone=future)
    await seed.save()
    got = {m["name"]: m for m in (await roadmap(client, project))["milestones"]}
    assert (got["v0.1.0"]["done"], got["v0.1.0"]["total"], got["v0.1.0"]["late"]) == (2, 5, True)
    assert (got["v0.2.0"]["done"], got["v0.2.0"]["total"], got["v0.2.0"]["late"]) == (1, 1, False)
    assert got["v0.3.0"]["late"] is False  # in the future
    assert list(got) == ["v0.1.0", "v0.2.0", "v0.3.0"]  # by target date


async def test_one_bar_per_dated_task_in_its_board_lane(client, project, seed):
    """TEST-TT-010-11 verifies REQ-TT-010-11: lanes by board, start or creation date to due date."""
    second = (
        await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Ops"})
    ).json()
    planned = await seed.task("Planned", start="2026-11-10", due="2026-11-20")
    created = await seed.task("From creation", due="2026-11-12", created="2026-11-02T08:00:00")
    await seed.task("On ops", board=second["slug"], due="2026-11-15")
    await seed.task("No due date")  # unscheduled, no bar
    await seed.task("Far away", start="2027-12-01", due="2028-01-01")  # a bar too (TT-073)
    await seed.task("Tagged", due="2026-11-16", tags=["web"])
    await seed.save()

    data = await roadmap(client, project)
    assert [lane["board"]["slug"] for lane in data["lanes"]] == ["board", "ops"]
    # By start since TT-060: Tagged was created on 11-01, From creation on 11-02, Planned starts 11-10.
    assert titles(data, 0) == ["Tagged", "From creation", "Planned", "Far away"]
    by_title = {b["task"]["title"]: b for b in bars(data, 0)}
    assert (by_title["Planned"]["start"], by_title["Planned"]["end"]) == (
        "2026-11-10",
        "2026-11-20",
    )
    assert (by_title["From creation"]["start"], by_title["From creation"]["end"]) == (
        "2026-11-02",
        "2026-11-12",
    )
    assert by_title["Planned"]["task"]["key"] == f"{project['key']}-{planned.number:03d}"
    assert titles(data, 1) == ["On ops"]
    assert created.id in {b["task"]["id"] for b in bars(data, 0)}
    assert data["window"] == {"start": "2026-11-01", "end": "2028-01-01"}
    assert data["today"] == "2026-11-04"

    only_ops = await roadmap(client, project, board="ops")
    assert [lane["board"]["slug"] for lane in only_ops["lanes"]] == ["ops"]
    tagged = await roadmap(client, project, tag="web")
    assert titles(tagged, 0) == ["Tagged"]
    assert (
        await client.get(f"/api/projects/{project['id']}/roadmap?board=nope")
    ).status_code == 404
    # a task created after its due date is a one day bar, not a negative one
    await seed.task("Late start", due="2026-11-01", created="2026-11-03T08:00:00")
    await seed.save()
    odd = {b["task"]["title"]: b for b in bars(await roadmap(client, project), 0)}["Late start"]
    assert odd["start"] == odd["end"] == "2026-11-01"


async def test_every_dated_task_is_a_bar_whatever_its_dates(client, project, seed):
    """TEST-TT-073-01 verifies REQ-TT-073-01: old, straddling and far tasks are all bars, uncut."""
    await seed.task("Ancient", column="Done", start="2021-03-01", due="2021-04-15")
    await seed.task("Last year", start="2025-09-01", due="2025-09-20")
    await seed.task("Straddles", start="2026-07-01", due="2026-11-20")
    await seed.task("Far ahead", start="2029-11-01", due="2029-11-21")
    await seed.task("Only due", due="2029-05-01", created="2026-11-02T09:00:00")
    await seed.task("No due date")
    await seed.save()
    got = {b["task"]["title"]: (b["start"], b["end"]) for b in bars(await roadmap(client, project))}
    assert got == {
        "Ancient": ("2021-03-01", "2021-04-15"),
        "Last year": ("2025-09-01", "2025-09-20"),
        "Straddles": ("2026-07-01", "2026-11-20"),
        "Only due": ("2026-11-02", "2029-05-01"),
        "Far ahead": ("2029-11-01", "2029-11-21"),
    }


async def test_the_window_is_the_range_of_the_data(client, project, seed):
    """TEST-TT-073-02 verifies REQ-TT-073-02: from the earliest to the latest of today, the bars and
    the milestones; there is no `months` any more."""

    async def window(**filters):
        got = (await roadmap(client, project, **filters))["window"]
        return got["start"], got["end"]

    assert await window() == ("2026-11-04", "2026-11-04")
    await seed.task("Old", start="2024-02-03", due="2024-03-01", tags=["old"])
    await seed.save()
    assert await window() == ("2024-02-03", "2026-11-04")
    await seed.milestone("Launch", "2028-06-30")
    await seed.task("Later", due="2029-01-01")
    await seed.save()
    assert await window() == ("2024-02-03", "2029-01-01")
    await seed.milestone("Kickoff", "2023-01-01")
    await seed.save()
    assert await window() == ("2023-01-01", "2029-01-01")
    # the filters narrow the bars, and the window follows them; milestones are always drawn
    assert await window(tag="old") == ("2023-01-01", "2028-06-30")
    data = await roadmap(client, project)
    # `months` is gone: the API ignores it, the MCP tool does not offer it
    assert await roadmap(client, project, months=1) == data
    from app.mcp_server import mcp

    tool = {t.name: t for t in await mcp.list_tools()}["get_roadmap"]
    assert "months" not in tool.input_schema["properties"]


async def test_done_and_overdue_flags(client, project, seed):
    """TEST-TT-010-12 verifies REQ-TT-010-12: done tasks are marked done, open late ones overdue."""
    await seed.task("Finished", column="Done", due="2026-10-30")
    await seed.task("Late", column="Todo", due="2026-11-03")
    await seed.task("Today", column="Todo", due="2026-11-04")
    await seed.task("Later", column="Todo", due="2026-11-20")
    await seed.save()
    got = {b["task"]["title"]: b for b in bars(await roadmap(client, project))}
    assert (got["Finished"]["done"], got["Finished"]["overdue"]) == (True, False)
    assert (got["Late"]["done"], got["Late"]["overdue"]) == (False, True)
    assert got["Today"]["overdue"] is False  # due today is not late yet
    assert got["Later"]["overdue"] is False


async def test_a_subtask_sits_under_its_parent_in_the_same_lane(client, project, seed):
    """TEST-TT-010-13 verifies REQ-TT-010-13: parent_id, and the row right after the parent."""
    other = (
        await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Ops"})
    ).json()
    first = await seed.task("First", due="2026-11-10", position=1)
    parent = await seed.task("Parent", due="2026-11-12", position=2)
    await seed.task("Last", due="2026-11-14", position=3)
    child = await seed.task("Child", due="2026-11-13", parent=parent, position=0)  # sorts first
    away = await seed.task("Away", board=other["slug"], due="2026-11-15", parent=parent)
    await seed.save()
    data = await roadmap(client, project)
    assert titles(data, 0) == ["First", "Parent", "Child", "Last"]
    assert [b["row"] for b in bars(data, 0)] == [0, 1, 2, 3]
    child_bar = bars(data, 0)[2]
    assert child_bar["parent_id"] == parent.id and child_bar["task"]["id"] == child.id
    assert titles(data, 1) == ["Away"]  # another board: its own lane
    assert bars(data, 1)[0]["parent_id"] == parent.id
    assert first.id == bars(data, 0)[0]["task"]["id"]
    assert away.id == bars(data, 1)[0]["task"]["id"]


async def test_blocking_links_between_visible_tasks_are_dependencies(client, project, seed):
    """TEST-TT-010-14 verifies REQ-TT-010-14: one dependency per blocks link, none for a hidden end."""
    a = await seed.task("A", due="2026-11-10")
    b = await seed.task("B", start="2026-11-11", due="2026-11-20")
    hidden = await seed.task("Hidden", due="2026-11-12", tags=["x"])
    unscheduled = await seed.task("No date")
    await seed.block(a, b)
    await seed.block(hidden, b)
    await seed.block(unscheduled, b)
    seed.db.add(TaskLink(source_id=a.id, target_id=hidden.id, type="relates_to"))
    await seed.save()
    data = await roadmap(client, project)
    assert {(d["from_id"], d["to_id"]) for d in data["dependencies"]} == {
        (a.id, b.id),
        (hidden.id, b.id),
    }
    # a filter that hides one end drops the dependency, and a link without a bar never draws
    none = await roadmap(client, project, tag="x")
    assert none["dependencies"] == []
    assert len((await roadmap(client, project))["dependencies"]) == 2


async def test_conflict_rule_boundaries(client, project, seed):
    """TEST-TT-010-16 verifies REQ-TT-010-15: the blocker's due date after the blocked start."""
    later = await seed.task("Blocker late", due="2026-12-10")
    early = await seed.task("Blocker early", due="2026-11-20")
    same_day = await seed.task("Blocker same day", due="2026-12-01")
    done_one = await seed.task("Blocker done", column="Done", due="2026-12-10")
    for name, blocker in [
        ("late", later),
        ("early", early),
        ("same", same_day),
        ("done", done_one),
    ]:
        blocked = await seed.task(f"Blocked by {name}", start="2026-12-01", due="2026-12-20")
        await seed.block(blocker, blocked)
    await seed.save()
    data = await roadmap(client, project)
    flags = {d["from_id"]: d["conflict"] for d in data["dependencies"]}
    assert flags == {later.id: True, early.id: False, same_day.id: False, done_one.id: False}
    marked = {
        b["task"]["title"]: b["conflict"]
        for b in bars(data)
        if b["task"]["title"].startswith("Blocked")
    }
    assert marked == {
        "Blocked by late": True,
        "Blocked by early": False,
        "Blocked by same": False,
        "Blocked by done": False,
    }


async def test_unscheduled_tasks_come_by_priority(client, project, seed):
    """TEST-TT-010-17 verifies REQ-TT-010-16: open tasks without a due date, urgent first."""
    await seed.task("Low", priority="low", position=1)
    await seed.task("Urgent", priority="urgent", position=3)
    await seed.task("Start only", priority="medium", start="2026-11-10", position=4)
    await seed.task("Medium first", priority="medium", position=2)
    await seed.task("High", priority="high", position=5)
    await seed.task("Done and undated", column="Done")
    await seed.task("Dated", due="2026-11-12")
    await seed.save()
    data = await roadmap(client, project)
    assert [t["task"]["title"] for t in data["unscheduled"]] == [
        "Urgent",
        "High",
        "Medium first",
        "Start only",
        "Low",
    ]
    assert data["unscheduled"][3]["start_date"] == "2026-11-10"
    assert data["unscheduled"][0]["task"]["key"].startswith(project["key"])


async def test_later_lists_open_ideas_quick_wins_first(client, project, seed):
    """TEST-TT-010-18 verifies REQ-TT-010-17: new and exploring ideas, impact then effort."""
    await seed.idea("Unscored")
    await seed.idea("Big and hard", impact=5, effort=3)
    await seed.idea("Big and easy", impact=5, effort=1, status="exploring")
    await seed.idea("Small", impact=2, effort=1)
    await seed.idea("Promoted", impact=5, effort=1, status="promoted")
    await seed.idea("Discarded", impact=5, effort=1, status="discarded")
    await seed.save()
    data = await roadmap(client, project)
    assert [i["title"] for i in data["later"]] == [
        "Big and easy",
        "Big and hard",
        "Small",
        "Unscored",
    ]
    assert {"id", "project_id", "title", "impact", "effort", "status", "tags"} <= set(
        data["later"][0]
    )


async def test_roadmap_is_for_project_admins_only(team):  # noqa: F811
    """TEST-TT-010-24 verifies REQ-TT-010-23 for the roadmap route: 403 below admin, 404 for strangers."""
    project = team["project"]
    url = f"/api/projects/{project['id']}/roadmap"
    assert (await team["pa"].get(url)).status_code == 200
    for who in ("editor", "reviewer", "auditor", "app_auditor"):
        assert (await team[who].get(url)).status_code == 403, who
    assert (await team["outsider"].get(url)).status_code == 404


async def count_queries(call):
    statements = []

    def record(conn, cursor, statement, *args):
        statements.append(statement)

    event.listen(engine.sync_engine, "before_cursor_execute", record)
    try:
        await call()
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", record)
    return len(statements)


async def test_the_query_count_does_not_grow_with_the_number_of_tasks(client, project, seed):
    """TEST-TT-010-26 verifies REQ-TT-010-25: the same number of queries for 10 and 500 tasks."""

    async def fill(count):
        blocker = None
        for i in range(count):
            row = await seed.task(f"t{i}", due="2026-11-20", tags=["a"], milestone=None)
            if blocker:
                await seed.block(blocker, row)
            blocker = row
            if i % 50 == 0:
                await seed.idea(f"idea {i}", impact=3, effort=2)
        await seed.save()

    async def call():
        return await client.get(f"/api/projects/{project['id']}/roadmap")

    await fill(10)
    small = await count_queries(call)
    await fill(490)
    large = await count_queries(call)
    assert small == large
    assert large < 15


async def test_dates_and_milestones_publish_events(client, project, seed, monkeypatch):
    """TEST-TT-010-27 verifies REQ-TT-010-26: a date or milestone change tells open pages."""
    sent = []
    monkeypatch.setattr(events, "publish", lambda name, data, pid=None: sent.append((name, pid)))
    row = await seed.task("Plan", due="2026-11-20")
    await seed.save()
    await client.patch(f"/api/tasks/{row.id}", json={"start_date": "2026-11-10"})
    made = (
        await client.post(
            f"/api/projects/{project['id']}/milestones",
            json={"name": "v1", "target_date": "2026-12-01"},
        )
    ).json()
    await client.patch(f"/api/milestones/{made['id']}", json={"target_date": "2026-12-02"})
    await client.patch(f"/api/tasks/{row.id}", json={"milestone_id": made["id"]})
    assert ("task.updated", project["id"]) in sent
    assert ("milestone.created", project["id"]) in sent
    assert ("milestone.updated", project["id"]) in sent
    assert sent.count(("task.updated", project["id"])) == 2


async def test_500_tasks_come_back_fast(client, project, seed):
    """TEST-TT-010-30 verifies REQ-TT-010-29: the API answers within 500 ms with 500 tasks."""
    parent = None
    for i in range(500):
        row = await seed.task(
            f"t{i}", due=f"2026-11-{1 + i % 28:02d}", start="2026-11-01", tags=["a"]
        )
        if i % 25 == 0:
            parent = row
        elif i % 3 == 0:
            await seed.block(parent, row)
    await seed.save()
    started = time.perf_counter()
    data = await roadmap(client, project)
    elapsed = time.perf_counter() - started
    assert len(bars(data)) == 500
    assert elapsed < 0.5, f"{elapsed:.3f}s"


async def test_today_overdue_and_creation_bars_use_one_clock(client, project, seed, frozen_clock):
    """TEST-TT-010-33 verifies REQ-TT-010-32: at 23:30 UTC all three agree on the date."""
    frozen_clock.value = at("2026-11-03T23:30:00")
    await seed.task("Created late", due="2026-11-03", created="2026-11-03T23:20:00")
    await seed.task("Due yesterday", due="2026-11-02", created="2026-10-20T10:00:00")
    await seed.save()
    data = await roadmap(client, project)
    assert data["today"] == "2026-11-03"
    got = {b["task"]["title"]: b for b in bars(data)}
    assert (got["Created late"]["start"], got["Created late"]["overdue"]) == ("2026-11-03", False)
    assert got["Due yesterday"]["overdue"] is True
    frozen_clock.value = at("2026-11-04T00:10:00")  # ten minutes later it is the next day
    data = await roadmap(client, project)
    assert data["today"] == "2026-11-04"
    assert {b["task"]["title"]: b for b in bars(data)}["Created late"]["overdue"] is True


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_get_roadmap_returns_what_the_page_gets(client, project, seed):
    """TEST-TT-010-25 verifies REQ-TT-010-24: the same lanes, bars, arrows, panels and milestones."""
    from tests.mcp_helpers import call, payload

    second = (
        await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Ops"})
    ).json()
    v1 = await seed.milestone("v1", "2026-12-01")
    a = await seed.task("A", due="2026-11-10", tags=["web"], milestone=v1)
    b = await seed.task("B", start="2026-11-05", due="2026-11-20", tags=["web"], priority="high")
    await seed.task("On ops", board=second["slug"], due="2026-11-15", parent=a)
    await seed.task("Unscheduled", priority="urgent", tags=["web"])
    await seed.block(a, b)
    await seed.idea("Later idea", impact=4, effort=2, tags=["web"])
    await seed.save()

    for filters in (
        {},
        {"board": "ops"},
        {"tag": "web"},
        {"board": "board", "tag": "web"},
    ):
        rest = await roadmap(client, project, **filters)
        via_mcp = payload(await call("get_roadmap", project=project["slug"], **filters))
        assert via_mcp == rest, filters
    assert len(rest["dependencies"]) == 1 and rest["later"]


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_mcp_errors_are_tool_errors(client, project):
    """TEST-TT-010-25 verifies REQ-TT-010-24: bad arguments raise a ToolError, not a stack trace."""
    from mcp.server.mcpserver.exceptions import ToolError

    from tests.mcp_helpers import call

    with pytest.raises(ToolError, match="not found"):
        await call("get_roadmap", project="nope")
    with pytest.raises(ToolError, match="not found"):
        await call("get_roadmap", project=project["slug"], board="nope")


async def test_mcp_roadmap_tools_follow_the_role_of_the_token_owner(team):  # noqa: F811
    """TEST-TT-010-24 verifies REQ-TT-010-23 for get_roadmap and create_milestone."""
    from mcp.server.mcpserver.exceptions import ToolError

    from app.mcp_server import current_principal
    from app.services.principal import Principal
    from tests.mcp_helpers import call, payload

    project = team["project"]

    async def as_claude(user, role="user"):
        return current_principal.set(Principal(user.id, user.username, role, "claude"))

    for who in ("editor", "reviewer", "auditor"):
        token = await as_claude(team[f"{who}_user"])
        try:
            with pytest.raises(ToolError, match="role here is"):
                await call("get_roadmap", project=project["slug"])
            with pytest.raises(ToolError, match="role here is"):
                await call("create_milestone", project=project["slug"], name="x", date="2026-12-01")
        finally:
            current_principal.reset(token)
    token = await as_claude(team["outsider_user"])
    try:
        with pytest.raises(ToolError, match="not found"):
            await call("get_roadmap", project=project["slug"])
    finally:
        current_principal.reset(token)
    token = await as_claude(team["pa_user"])
    try:
        made = payload(
            await call("create_milestone", project=project["slug"], name="ok", date="2026-12-01")
        )
        assert made["name"] == "ok"
        assert (
            payload(await call("get_roadmap", project=project["slug"]))["milestones"][0]["name"]
            == "ok"
        )
    finally:
        current_principal.reset(token)


def test_routers_and_tools_hold_no_roadmap_query():
    """TEST-TT-010-26 verifies REQ-TT-010-25: the routes and MCP tools only call the services."""
    from pathlib import Path

    app = Path(__file__).resolve().parents[1] / "app"
    for path in [app / "api" / "roadmap.py", app / "api" / "milestones.py", app / "mcp_server.py"]:
        text = path.read_text()
        for query in ("select(", ".execute(", ".scalars(", ".scalar("):
            assert query not in text, f"{path.name} runs a query ({query})"


async def test_bars_carry_their_status_colour_and_rank(client, project, seed):
    """TEST-TT-029-01 verifies REQ-TT-029-01: the column's colour (or none) and its place on the board."""
    cols = await seed.columns()
    order = [c.name for c in sorted(cols.values(), key=lambda c: c.position)]
    await seed.task("In third", column=order[2], due="2026-11-10")
    await seed.task("In first", column=order[0], due="2026-11-10")
    await seed.save()
    r = await client.patch(f"/api/columns/{cols[order[2]].id}", json={"color": "#123456"})
    assert r.status_code == 200, r.text
    got = {b["task"]["title"]: b for b in bars(await roadmap(client, project))}
    assert (got["In third"]["status_rank"], got["In third"]["status_color"]) == (2, "#123456")
    assert (got["In first"]["status_rank"], got["In first"]["status_color"]) == (0, None)
    assert got["In third"]["task"]["column_name"] == order[2]


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_milestone_narrows_bars_and_unscheduled_tasks(client, project, seed):
    """TEST-TT-055-02 verifies REQ-TT-055-02: `milestone=<id>` or `none`, the same on MCP."""
    from mcp.server.mcpserver.exceptions import ToolError

    from tests.mcp_helpers import call, payload

    v1 = await seed.milestone("v1", "2026-12-01")
    v2 = await seed.milestone("v2", "2027-01-15")
    await seed.task("In v1", due="2026-11-10", milestone=v1)
    await seed.task("In v1, undated", milestone=v1)
    await seed.task("In v2", due="2026-11-12", milestone=v2)
    await seed.task("In none", due="2026-11-14")
    await seed.task("In none, undated")
    await seed.save()

    one = await roadmap(client, project, milestone=v1.id)
    assert titles(one) == ["In v1"]
    assert [t["task"]["title"] for t in one["unscheduled"]] == ["In v1, undated"]
    assert len(one["milestones"]) == 2  # the milestone list itself is not narrowed

    none = await roadmap(client, project, milestone="none")
    assert titles(none) == ["In none"]
    assert [t["task"]["title"] for t in none["unscheduled"]] == ["In none, undated"]

    r = await client.get(f"/api/projects/{project['id']}/roadmap?milestone=soon")
    assert r.status_code == 422, r.text

    for value in (str(v2.id), "none"):
        rest = await roadmap(client, project, milestone=value)
        via_mcp = payload(await call("get_roadmap", project=project["slug"], milestone=value))
        assert via_mcp == rest, value
    with pytest.raises(ToolError, match="milestone"):
        await call("get_roadmap", project=project["slug"], milestone="soon")
