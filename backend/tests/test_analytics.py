"""KPIs of a project (TT-009): computed from tasks and the activity log, for project admins."""

from datetime import UTC, date, datetime

import pytest
from mcp.server.mcpserver.exceptions import ToolError
from sqlalchemy import select

from app.models import ActivityLog, Column, Task
from tests.mcp_helpers import call, payload

# A Wednesday, noon UTC. A 30 day window starts on Tuesday 2026-10-06.
NOW = datetime(2026, 11, 4, 12, 0, tzinfo=UTC)
WEEKS_30 = ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02"]


def at(text: str) -> datetime:
    return datetime.fromisoformat(text).replace(tzinfo=UTC)


@pytest.fixture(autouse=True)
def _now(frozen_clock):
    frozen_clock.value = NOW


class Seed:
    """Tasks and activity with fixed timestamps (the app's own writes use the real clock)."""

    def __init__(self, db, project, columns):
        self.db, self.project, self.columns = db, project, columns
        self.number = 0

    async def task(
        self, created, column="Backlog", *, title=None, tags=(), due=None, actor="user", idea=None
    ):
        self.number += 1
        col = self.columns[column]
        task = Task(
            project_id=self.project["id"],
            number=self.number,
            column_id=col.id,
            title=title or f"task {self.number}",
            created_at=at(created),
            tags=list(tags),
            due_date=date.fromisoformat(due) if due else None,
            position=float(self.number),
            idea_id=idea,
        )
        self.db.add(task)
        await self.db.flush()
        await self.log(task, "created", created, actor)
        return task

    async def log(self, task, action, when, actor="user", payload=None):
        self.db.add(
            ActivityLog(
                entity_type="task",
                entity_id=task.id,
                action=action,
                actor=actor,
                payload=payload or {},
                created_at=at(when),
            )
        )

    async def move(self, task, column, when, actor="user"):
        target = self.columns[column] if isinstance(column, str) else column
        await self.log(task, "moved", when, actor, {"from": task.column_id, "to": target.id})
        task.column_id = target.id

    async def done(self, task, when):
        await self.move(task, "Done", when)

    async def save(self):
        await self.db.commit()


@pytest.fixture
async def project(client):
    r = await client.post("/api/projects", json={"name": "Alpha"})
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
async def seed(db, project):
    rows = (await db.scalars(select(Column))).all()
    return Seed(db, project, {c.name: c for c in rows})


def url(project, **params):
    query = "&".join(f"{k}={v}" for k, v in params.items())
    return f"/api/projects/{project['id']}/analytics" + (f"?{query}" if query else "")


async def kpis(client, project, **params):
    r = await client.get(url(project, **params))
    assert r.status_code == 200, r.text
    return r.json()


def counts(block):
    return {w["week"]: w["count"] for w in block["weeks"] if w["count"]}


async def test_throughput_counts_done_entries_per_week(client, project, seed):
    """TEST-TT-009-01 verifies REQ-TT-009-01: both kinds of done entry, per week, in the period."""
    tuesday = await seed.task("2026-10-01T09:00:00")
    await seed.done(tuesday, "2026-10-13T10:00:00")  # a Tuesday in the week of 10-12
    again = await seed.task("2026-10-01T09:00:00")
    await seed.done(again, "2026-10-14T10:00:00")
    await seed.move(again, "Todo", "2026-10-15T10:00:00")
    await seed.done(again, "2026-10-28T10:00:00")  # finished again: counted twice
    await seed.task("2026-10-21T08:00:00", column="Done")  # created done: its creation week
    old = await seed.task("2026-09-01T09:00:00")
    await seed.done(old, "2026-10-05T23:59:00")  # before the window
    await seed.save()
    data = await kpis(client, project)
    assert [w["week"] for w in data["throughput"]["weeks"]] == WEEKS_30
    assert counts(data["throughput"]) == {"2026-10-12": 2, "2026-10-19": 1, "2026-10-26": 1}
    assert data["throughput"]["total"] == 4


async def test_created_vs_completed_per_week(client, project, seed):
    """TEST-TT-009-07 verifies REQ-TT-009-07: created, completed and the net per week."""
    a = await seed.task("2026-10-12T09:00:00")  # a Monday
    await seed.done(a, "2026-10-14T09:00:00")
    await seed.task("2026-10-20T09:00:00")
    await seed.task("2026-10-21T09:00:00", tags=["x"])
    await seed.save()
    weeks = {w["week"]: w for w in (await kpis(client, project))["created_vs_completed"]["weeks"]}
    assert (weeks["2026-10-12"]["created"], weeks["2026-10-12"]["completed"]) == (1, 1)
    assert weeks["2026-10-12"]["net"] == 0
    assert (weeks["2026-10-19"]["created"], weeks["2026-10-19"]["net"]) == (2, 2)
    only_x = await kpis(client, project, tag="x")
    weeks = {w["week"]: w for w in only_x["created_vs_completed"]["weeks"]}
    assert weeks["2026-10-19"]["created"] == 1 and weeks["2026-10-12"]["created"] == 0


async def test_data_rules(client, project, seed, db):
    """TEST-TT-009-17 verifies REQ-TT-009-17: deleted tasks, reopen, deleted column, boards."""
    gone = await seed.task("2026-10-07T09:00:00")
    await seed.done(gone, "2026-10-08T09:00:00")
    kept = await seed.task("2026-10-07T09:00:00")
    await seed.done(kept, "2026-10-09T09:00:00")
    await seed.save()
    await db.delete(gone)  # its activity rows stay in the log
    await db.commit()
    data = await kpis(client, project)
    assert data["throughput"]["total"] == 1

    # moved into a column that was deleted later: never a done entry
    temp = Column(board_id=seed.columns["Done"].board_id, name="Temp", position=9.0, is_done=True)
    db.add(temp)
    await db.flush()
    drifter = await seed.task("2026-10-10T09:00:00")
    await seed.move(drifter, temp, "2026-10-11T09:00:00")
    await seed.move(drifter, "Todo", "2026-10-12T09:00:00")
    await seed.save()
    await db.delete(temp)
    await db.commit()
    data = await kpis(client, project)
    assert data["throughput"]["total"] == 1


async def test_cross_board_task_counts_on_its_current_board(client, project, seed, db):
    """TEST-TT-009-17 verifies REQ-TT-009-17 (d): a moved task counts where it is now."""
    second = (
        await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Two"})
    ).json()
    columns = (await db.scalars(select(Column).where(Column.board_id == second["id"]))).all()
    other_done = next(c for c in columns if c.is_done)
    t = await seed.task("2026-10-10T09:00:00")
    await seed.move(t, other_done, "2026-10-12T09:00:00")
    await seed.save()
    first = await kpis(client, project, board="board")
    assert first["throughput"]["total"] == 0
    assert (await kpis(client, project, board=second["slug"]))["throughput"]["total"] == 1


async def test_time_zone_and_monday_weeks(client, project, seed):
    """TEST-TT-009-14 verifies REQ-TT-009-14: local weeks from the tz sent, UTC by default."""
    t = await seed.task("2026-10-20T09:00:00")
    await seed.done(t, "2026-11-02T04:30:00")  # Sunday 23:30 in New York
    await seed.save()
    assert counts((await kpis(client, project))["throughput"]) == {"2026-11-02": 1}
    ny = await kpis(client, project, tz="America/New_York")
    assert counts(ny["throughput"]) == {"2026-10-26": 1}
    assert ny["tz"] == "America/New_York"
    assert ny["window_start"].endswith("Z") or "+00:00" in ny["window_start"]
    bad = await client.get(url(project, tz="Mars/Base"))
    assert bad.status_code == 422


async def test_filters_are_validated(client, project, seed):
    """TEST-TT-009-10 verifies REQ-TT-009-10: period 7/30/90, known board, optional tag."""
    for period in (14, 0, "abc"):
        assert (await client.get(url(project, period=period))).status_code == 422
    assert (await client.get(url(project, board="nope"))).status_code == 404
    for period in (7, 30, 90):
        data = await kpis(client, project, period=period)
        assert data["period"] == period
    assert (await kpis(client, project))["period"] == 30
    t = await seed.task("2026-11-03T09:00:00", tags=["a"])
    await seed.done(t, "2026-11-03T10:00:00")
    await seed.save()
    assert (await kpis(client, project, period=7, tag="a"))["throughput"]["total"] == 1
    assert (await kpis(client, project, period=7, tag="b"))["throughput"]["total"] == 0
    assert (await kpis(client, project, period=7, board="board"))["throughput"]["total"] == 1


@pytest.fixture
async def team(client, make_user, as_user, project):
    people = {}
    for role in ("admin", "editor", "reviewer", "auditor"):
        user = await make_user(f"the.{role}", "user")
        r = await client.post(
            f"/api/projects/{project['id']}/members", json={"username": user.username, "role": role}
        )
        assert r.status_code == 201, r.text
        people[role] = await as_user(user)
    people["app_auditor"] = await as_user(await make_user("app.auditor", "auditor"))
    people["outsider"] = await as_user(await make_user("the.outsider", "user"))
    return people


async def test_only_project_admins_see_analytics(client, project, team, anon, make_user, as_user):
    """TEST-TT-009-12 verifies REQ-TT-009-12; TEST-TT-036-05 verifies REQ-TT-036-05: 404 below
    admin as for strangers (TT-036), 401 anonymous; other areas keep their 403."""
    assert (await team["admin"].get(url(project))).status_code == 200
    for role in ("editor", "reviewer", "auditor", "app_auditor"):
        assert (await team[role].get(url(project))).status_code == 404, role
    assert (await team["outsider"].get(url(project))).status_code == 404
    # an application admin who is only an editor of the project
    boss = await make_user("the.boss", "admin")
    await client.post(
        f"/api/projects/{project['id']}/members", json={"username": "the.boss", "role": "editor"}
    )
    assert (await (await as_user(boss)).get(url(project))).status_code == 404
    assert (await anon.get(url(project))).status_code == 401
    # Outside Analytics a role that is too low still gets 403.
    r = await team["editor"].patch(
        f"/api/projects/{project['id']}", json={"settings": {"people_metrics": False}}
    )
    assert r.status_code == 403


async def test_lead_time_median_and_p85(client, project, seed):
    """TEST-TT-009-02 verifies REQ-TT-009-02: first done entry minus creation, in days."""
    for days in (1, 2, 10):
        t = await seed.task("2026-10-10T00:00:00")
        done = at("2026-10-10T00:00:00").replace(day=10 + days)
        await seed.done(t, done.isoformat())
    reopened = await seed.task("2026-10-10T00:00:00")
    await seed.done(reopened, "2026-10-11T00:00:00")  # first entry: 1 day
    await seed.move(reopened, "Todo", "2026-10-12T00:00:00")
    await seed.done(reopened, "2026-10-30T00:00:00")  # the second entry is not used
    await seed.task("2026-10-10T00:00:00")  # still open: not in the sample
    await seed.save()
    lead = (await kpis(client, project))["lead_time"]
    # sample 1, 1, 2, 10: median 1.5, p85 = 2 + (10 - 2) * 0.55
    assert lead == {"median_days": 1.5, "p85_days": 6.4, "count": 4}


async def test_lead_time_without_a_sample(client, project, seed):
    """TEST-TT-009-02 verifies REQ-TT-009-02: no sample, null values and a count of 0."""
    await seed.task("2026-10-10T00:00:00")
    await seed.save()
    data = await kpis(client, project)
    assert data["lead_time"] == {"median_days": None, "p85_days": None, "count": 0}
    assert data["cycle_time"] == {"median_days": None, "p85_days": None, "count": 0}


async def test_cycle_time_starts_when_work_leaves_the_first_column(client, project, seed):
    """TEST-TT-009-03 verifies REQ-TT-009-03: first move out of the first column to done."""
    a = await seed.task("2026-10-10T00:00:00", column="Backlog")
    await seed.move(a, "In Progress", "2026-10-12T00:00:00")  # leaves Backlog after 2 days
    await seed.done(a, "2026-10-15T00:00:00")  # 3 days of cycle
    b = await seed.task("2026-10-10T00:00:00", column="In Progress")  # created past the first
    await seed.done(b, "2026-10-12T00:00:00")
    c = await seed.task("2026-10-10T00:00:00", column="Backlog")
    await seed.done(c, "2026-10-14T00:00:00")  # straight to done: leaves and finishes together
    d = await seed.task("2026-10-10T00:00:00", column="Backlog")  # never finished
    await seed.move(d, "Todo", "2026-10-11T00:00:00")
    await seed.save()
    data = await kpis(client, project)
    assert data["cycle_time"]["count"] == 2  # a (3 days) and c (0 days)
    assert data["cycle_time"]["median_days"] == 1.5
    assert data["lead_time"]["count"] == 3


async def test_wip_per_open_column_with_limits(client, project, seed, db):
    """TEST-TT-009-04 verifies REQ-TT-009-04: open tasks per non-done column, flag over limit."""
    seed.columns["In Progress"].wip_limit = 2
    seed.columns["Review"].wip_limit = 1
    for _ in range(3):
        await seed.task("2026-09-01T09:00:00", column="In Progress", tags=["x"])
    await seed.task("2026-09-01T09:00:00", column="Review")
    await seed.task("2026-09-01T09:00:00", column="Done")
    await seed.save()
    data = await kpis(client, project)
    cols = {c["name"]: c for c in data["wip"]["columns"]}
    assert "Done" not in cols
    assert (data["wip"]["total"], data["wip"]["over_limit_count"]) == (4, 1)
    assert (cols["In Progress"]["count"], cols["In Progress"]["over_limit"]) == (3, True)
    assert (cols["Review"]["count"], cols["Review"]["over_limit"]) == (1, False)  # equal: fine
    assert cols["Backlog"]["wip_limit"] is None and cols["Backlog"]["over_limit"] is False
    # the period does not change WIP; the tag does
    assert (await kpis(client, project, period=7))["wip"] == data["wip"]
    tagged = {
        c["name"]: c["count"] for c in (await kpis(client, project, tag="x"))["wip"]["columns"]
    }
    assert tagged["In Progress"] == 3 and tagged["Review"] == 0


async def test_blocked_tasks_with_age(client, project, seed, db):
    """TEST-TT-009-05 verifies REQ-TT-009-05: blocked by an open task, once, oldest first."""
    from app.models import TaskLink

    blocker1 = await seed.task("2026-10-01T12:00:00", column="In Progress")
    blocker2 = await seed.task("2026-10-01T12:00:00", column="Todo")
    finished = await seed.task("2026-10-01T12:00:00", column="Done")
    twice = await seed.task("2026-10-20T12:00:00", title="blocked twice")
    older = await seed.task("2026-10-10T12:00:00", title="blocked by a done one")
    oldest = await seed.task("2026-10-02T12:00:00", title="blocked oldest")
    await seed.save()
    for source, target in (
        (blocker1, twice),
        (blocker2, twice),
        (finished, older),
        (blocker1, oldest),
    ):
        db.add(TaskLink(source_id=source.id, target_id=target.id, type="blocks"))
    await db.commit()
    blocked = (await kpis(client, project))["blocked"]
    assert blocked["count"] == 2
    assert [t["title"] for t in blocked["tasks"]] == ["blocked oldest", "blocked twice"]
    assert blocked["tasks"][0]["age_days"] == 33.0  # 2026-10-02 12:00 to 2026-11-04 12:00


async def test_overdue_and_oldest_open(client, project, seed):
    """TEST-TT-009-06 verifies REQ-TT-009-06: overdue by local day, lists capped at 10."""
    for n in range(12):
        await seed.task(f"2026-09-{n + 1:02d}T09:00:00", due=f"2026-10-{n + 1:02d}", title=f"o{n}")
    await seed.task("2026-10-30T09:00:00", due="2026-11-03", title="yesterday")
    await seed.task("2026-10-30T09:00:00", due="2026-11-04", title="today")
    done = await seed.task("2026-09-01T09:00:00", due="2026-10-01", title="finished")
    await seed.done(done, "2026-10-02T09:00:00")
    await seed.save()
    data = await kpis(client, project)
    overdue = data["overdue"]
    assert overdue["count"] == 13  # 12 + yesterday
    assert len(overdue["tasks"]) == 10
    assert [t["title"] for t in overdue["tasks"][:2]] == ["o0", "o1"]
    assert overdue["tasks"][0]["days_overdue"] == 34
    oldest = data["oldest_open"]["tasks"]
    assert len(oldest) == 10 and oldest[0]["title"] == "o0"
    assert oldest[0]["age_days"] == round(
        (NOW - at("2026-09-01T09:00:00")).total_seconds() / 86400, 1
    )
    # far east it is already the 5th, so the task due on the 4th is overdue too
    late = await kpis(client, project, tz="Pacific/Kiritimati")  # already the 5th there
    assert late["overdue"]["count"] == 14


async def test_claude_share_per_week(client, project, seed):
    """TEST-TT-009-08 verifies REQ-TT-009-08: tasks created and activity rows by actor."""
    a = await seed.task("2026-10-27T09:00:00", actor="claude")
    await seed.task("2026-10-28T09:00:00", actor="user")
    await seed.task("2026-10-29T09:00:00", actor="user")
    await seed.log(a, "updated", "2026-10-29T10:00:00", "claude")
    b = await seed.task("2026-10-13T09:00:00", actor="user")
    gone = await seed.task("2026-10-27T09:00:00", actor="claude")
    await seed.save()
    await seed.db.delete(gone)
    await seed.db.commit()
    data = await kpis(client, project)
    weeks = {w["week"]: w for w in data["claude_share"]["weeks"]}
    week = weeks["2026-10-26"]
    assert (week["created_claude"], week["created_user"]) == (1, 2)
    assert week["created_share"] == 33.3
    assert (week["activity_claude"], week["activity_user"]) == (2, 2)
    assert week["activity_share"] == 50.0
    empty = weeks["2026-10-19"]
    assert empty["created_share"] is None and empty["activity_share"] is None
    totals = data["claude_share"]["totals"]
    assert (totals["activity_claude"], totals["activity_user"]) == (2, 3)
    assert b.id  # the 13th falls in the week of 10-12, counted for the user
    assert weeks["2026-10-12"]["created_user"] == 1


async def test_changes_count_includes_moves_into_a_deleted_column(client, project, seed, db):
    """TEST-TT-009-17 verifies REQ-TT-009-17 (c): the move counts as activity, not as done."""
    temp = Column(board_id=seed.columns["Done"].board_id, name="Temp", position=9.0, is_done=True)
    db.add(temp)
    await db.flush()
    t = await seed.task("2026-10-10T09:00:00")
    await seed.move(t, temp, "2026-10-11T09:00:00")
    await seed.move(t, "Todo", "2026-10-12T09:00:00")
    await seed.save()
    await db.delete(temp)
    await db.commit()
    data = await kpis(client, project)
    assert data["throughput"]["total"] == 0
    assert data["claude_share"]["totals"]["activity_user"] == 3


async def test_ideas_funnel_snapshot(client, project, seed, db):
    """TEST-TT-009-09 verifies REQ-TT-009-09: ideas by status and tasks that came from ideas."""
    from app.models import Idea

    ideas = [
        Idea(project_id=project["id"], title=f"i{n}", status=s, tags=tags)
        for n, (s, tags) in enumerate(
            [("new", []), ("new", ["t"]), ("exploring", []), ("promoted", ["t"]), ("discarded", [])]
        )
    ]
    db.add_all(ideas)
    await db.flush()
    await seed.task("2026-10-10T09:00:00", idea=ideas[3].id)
    await seed.task("2026-10-10T09:00:00", idea=ideas[3].id)
    await seed.task("2026-10-10T09:00:00")
    await seed.save()
    funnel = (await kpis(client, project))["ideas_funnel"]
    assert funnel == {
        "new": 2,
        "exploring": 1,
        "promoted": 1,
        "discarded": 1,
        "tasks_from_ideas": 2,
    }
    tagged = (await kpis(client, project, tag="t", board="board", period=7))["ideas_funnel"]
    assert tagged["new"] == 1 and tagged["promoted"] == 1 and tagged["exploring"] == 0
    await db.delete(ideas[3])  # the link on the tasks is cleared
    await db.commit()
    assert (await kpis(client, project))["ideas_funnel"]["tasks_from_ideas"] == 0


def drill_url(project, kpi, **params):
    query = "&".join(f"{k}={v}" for k, v in {"kpi": kpi, **params}.items())
    return f"/api/projects/{project['id']}/analytics/tasks?{query}"


async def drill(client, project, kpi, **params):
    r = await client.get(drill_url(project, kpi, **params))
    assert r.status_code == 200, r.text
    return r.json()


async def test_drill_down_lists_exactly_what_each_number_counts(client, project, seed, db):
    """TEST-TT-009-11 verifies REQ-TT-009-11: a list as long as the number it explains."""
    from app.models import Idea, TaskLink

    idea = Idea(project_id=project["id"], title="i", status="promoted")
    db.add(idea)
    await db.flush()
    a = await seed.task("2026-10-07T09:00:00", actor="claude", idea=idea.id, due="2026-10-20")
    await seed.move(a, "In Progress", "2026-10-08T09:00:00")
    await seed.done(a, "2026-10-14T09:00:00")
    await seed.move(a, "Review", "2026-10-15T09:00:00")
    await seed.done(a, "2026-10-28T09:00:00")
    b = await seed.task("2026-10-21T09:00:00", due="2026-10-22")
    c = await seed.task("2026-10-22T09:00:00", column="In Progress", due="2026-11-01")
    await seed.save()
    db.add(TaskLink(source_id=c.id, target_id=b.id, type="blocks"))
    await db.commit()
    data = await kpis(client, project)

    expected = {
        "throughput": data["throughput"]["total"],
        "created": sum(w["created"] for w in data["created_vs_completed"]["weeks"]),
        "lead_time": data["lead_time"]["count"],
        "cycle_time": data["cycle_time"]["count"],
        "wip": sum(w["count"] for w in data["wip"]["columns"]),
        "blocked": data["blocked"]["count"],
        "overdue": data["overdue"]["count"],
        "activity": sum(
            data["claude_share"]["totals"][k] for k in ("activity_claude", "activity_user")
        ),
        "ideas": data["ideas_funnel"]["tasks_from_ideas"],
    }
    assert expected["throughput"] == 2 and expected["overdue"] == 2 and expected["blocked"] == 1
    for kpi, number in expected.items():
        rows = await drill(client, project, kpi)
        assert len(rows) == number, kpi
    assert len(await drill(client, project, "oldest_open")) == 2

    row = (await drill(client, project, "throughput", week="2026-10-26"))[0]
    assert (row["key"], row["title"], row["column_name"], row["board_name"]) == (
        "ALP-001",
        a.title,
        "Done",
        "Board",
    )
    assert row["board_slug"] == "board"
    assert row["at"].startswith("2026-10-28T09:00")
    assert len(await drill(client, project, "throughput", week="2026-10-12")) == 1
    assert len(await drill(client, project, "created", actor="claude")) == 1
    assert len(await drill(client, project, "wip", column=seed.columns["In Progress"].id)) == 1
    assert len(await drill(client, project, "activity", actor="claude")) == 1
    assert len(await drill(client, project, "activity", actor="user")) == 6


async def test_drill_down_names_a_deleted_column(client, project, seed, db):
    """TEST-TT-009-17 verifies REQ-TT-009-17 (c): the move is listed, as "deleted column"."""
    temp = Column(board_id=seed.columns["Done"].board_id, name="Temp", position=9.0, is_done=True)
    db.add(temp)
    await db.flush()
    t = await seed.task("2026-10-10T09:00:00")
    await seed.move(t, temp, "2026-10-11T09:00:00")
    await seed.move(t, "Todo", "2026-10-12T09:00:00")
    await seed.save()
    await db.delete(temp)
    await db.commit()
    rows = await drill(client, project, "activity")
    assert sorted(r["column_name"] for r in rows) == ["Todo", "Todo", "deleted column"]
    assert await drill(client, project, "throughput") == []


async def test_drill_down_rules(client, project, seed, team):
    """TEST-TT-009-11 verifies REQ-TT-009-11: unknown kpi is 422; admins only (REQ-TT-009-12).
    TEST-TT-036-05 verifies REQ-TT-036-05: 404 below admin."""
    assert (await client.get(drill_url(project, "nope"))).status_code == 422
    link = drill_url(project, "wip")
    assert (await team["admin"].get(link)).status_code == 200
    assert (await team["editor"].get(link)).status_code == 404
    assert (await team["outsider"].get(link)).status_code == 404


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_get_kpis_tool_gives_the_page_numbers(client, project, seed):
    """TEST-TT-009-13 verifies REQ-TT-009-13: the tool and the API agree for the same filters."""
    t = await seed.task("2026-10-20T09:00:00", tags=["x"], actor="claude")
    await seed.done(t, "2026-11-02T04:30:00")
    await seed.task("2026-10-21T09:00:00", tags=["x"], due="2026-10-30")
    await seed.save()
    for args, params in (
        ({}, {}),
        (
            {"days": 90, "tag": "x", "tz": "America/New_York"},
            {"period": 90, "tag": "x", "tz": "America/New_York"},
        ),
        ({"days": 7, "board": "board"}, {"period": 7, "board": "board"}),
    ):
        got = payload(await call("get_kpis", project="alpha", **args))
        assert got == await kpis(client, project, **params)
    assert got["period"] == 7


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_get_kpis_tool_refuses_with_a_message(client, project, make_user, db):
    """TEST-TT-009-13 verifies REQ-TT-009-13: bad values and non-admins give a tool error."""
    from app.models import ActivityLog
    from app.services.principal import Principal
    from tests import mcp_helpers

    with pytest.raises(ToolError, match="14"):
        await call("get_kpis", project="alpha", days=14)
    with pytest.raises(ToolError, match="Mars/Base"):
        await call("get_kpis", project="alpha", tz="Mars/Base")
    with pytest.raises(ToolError, match="not found"):
        await call("get_kpis", project="nope")
    with pytest.raises(ToolError, match="not found"):
        await call("get_kpis", project="alpha", board="nope")
    editor = await make_user("the.editor", "user")
    await client.post(
        f"/api/projects/{project['id']}/members", json={"username": "the.editor", "role": "editor"}
    )
    mcp_helpers._who[:] = [Principal(editor.id, editor.username, "user", "claude")]
    with pytest.raises(ToolError, match="not found"):  # TEST-TT-036-04: 404 below admin
        await call("get_kpis", project="alpha")
    before = len((await db.scalars(select(ActivityLog))).all())
    mcp_helpers._who[:] = [Principal(client.user.id, client.username, "admin", "claude")]
    await call("get_kpis", project="alpha")
    assert len((await db.scalars(select(ActivityLog))).all()) == before  # read only


async def test_all_kpis_are_fast_on_a_big_project(client, project, seed, db):
    """TEST-TT-009-16 verifies REQ-TT-009-16: 1,000 tasks, 10,000 activity rows, under 1 s."""
    import time
    from datetime import timedelta

    from sqlalchemy import insert

    cols = list(seed.columns.values())
    created = at("2026-10-07T09:00:00")
    await db.execute(
        insert(Task),
        [
            {
                "project_id": project["id"],
                "number": n,
                "column_id": cols[n % len(cols)].id,
                "title": f"task {n}",
                "created_at": created + timedelta(minutes=n),
                "tags": ["a"] if n % 3 == 0 else [],
                "due_date": date(2026, 10, 1 + n % 28),
                "position": float(n),
            }
            for n in range(1, 1001)
        ],
    )
    ids = (await db.scalars(select(Task.id))).all()
    todo, done = seed.columns["Todo"].id, seed.columns["Done"].id
    await db.execute(
        insert(ActivityLog),
        [
            {
                "entity_type": "task",
                "entity_id": ids[n % 1000],
                "action": "created" if n < 1000 else "moved",
                "actor": "claude" if n % 4 == 0 else "user",
                "payload": {} if n < 1000 else {"from": todo, "to": done if n % 2 else todo},
                "created_at": created + timedelta(minutes=n),
            }
            for n in range(10000)
        ],
    )
    await db.commit()
    started = time.perf_counter()
    r = await client.get(url(project, period=30))
    elapsed = time.perf_counter() - started
    assert r.status_code == 200
    assert r.json()["throughput"]["total"] > 1000
    assert elapsed < 1.0, f"{elapsed:.2f} s"
