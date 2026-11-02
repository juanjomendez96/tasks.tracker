"""KPIs of a project (TT-009): computed from tasks and the activity log, for project admins."""

from datetime import UTC, date, datetime

import pytest
from sqlalchemy import select

from app.models import ActivityLog, Column, Task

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
    """TEST-TT-009-12 verifies REQ-TT-009-12: 403 below admin, 404 for strangers, 401 anonymous."""
    assert (await team["admin"].get(url(project))).status_code == 200
    for role in ("editor", "reviewer", "auditor", "app_auditor"):
        assert (await team[role].get(url(project))).status_code == 403, role
    assert (await team["outsider"].get(url(project))).status_code == 404
    # an application admin who is only an editor of the project
    boss = await make_user("the.boss", "admin")
    await client.post(
        f"/api/projects/{project['id']}/members", json={"username": "the.boss", "role": "editor"}
    )
    assert (await (await as_user(boss)).get(url(project))).status_code == 403
    assert (await anon.get(url(project))).status_code == 401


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
