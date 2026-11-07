"""TT-065: Home's later blocks, My numbers and Ideas and Claude (`GET /api/me/home`, `get_home`)."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

from datetime import UTC, datetime
from itertools import count

from sqlalchemy import select

from app.models import ActivityLog, Board, Column, Task
from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import team  # noqa: F401  (fixture)

# A Wednesday, noon UTC: this week starts on Monday 2026-11-02; 30 days start on 2026-10-06.
NOW = datetime(2026, 11, 4, 12, 0, tzinfo=UTC)
WEEKS = ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02"]
numbers = count(1000)  # task numbers the API's own counter never reaches in a test


def at(text: str) -> datetime:
    return datetime.fromisoformat(text).replace(tzinfo=UTC)


async def columns(db, project_id: int) -> dict[str, Column]:
    rows = await db.scalars(
        select(Column)
        .join(Board, Board.id == Column.board_id)
        .where(Board.project_id == project_id)
    )
    return {c.name: c for c in rows}


async def log(db, entity: str, entity_id: int, action: str, when: str, payload=None):
    db.add(
        ActivityLog(
            entity_type=entity,
            entity_id=entity_id,
            action=action,
            actor="user",
            payload=payload or {},
            created_at=at(when),
        )
    )


async def task(db, project_id: int, created: str, assignee: int | None, title: str) -> Task:
    """A task with a fixed creation time (the app's own writes use the real clock)."""
    cols = await columns(db, project_id)
    t = Task(
        project_id=project_id,
        number=next(numbers),
        column_id=cols["Backlog"].id,
        title=title,
        created_at=at(created),
        tags=[],
        position=1.0,
        assignee_id=assignee,
    )
    db.add(t)
    await db.flush()
    await log(db, "task", t.id, "created", created)
    return t


async def move(db, t: Task, column: str, when: str):
    target = (await columns(db, t.project_id))[column]
    await log(db, "task", t.id, "moved", when, {"from": t.column_id, "to": target.id})
    t.column_id = target.id


async def home(c, tz: str = "UTC") -> dict:
    r = await c.get(f"/api/me/home?tz={tz}")
    assert r.status_code == 200, r.text
    return r.json()


def titles(rows: list[dict]) -> list[str]:
    return [r["task"]["title"] for r in rows]


async def second_project(client, team) -> int:
    """Beta: the editor is a member, until a test takes the membership away."""
    r = await client.post("/api/projects", json={"name": "Beta", "first_admin_username": "the.pa"})
    assert r.status_code == 201, r.text
    pid = r.json()["id"]
    r = await team["pa"].post(
        f"/api/projects/{pid}/members", json={"username": "the.editor", "role": "editor"}
    )
    assert r.status_code == 201, r.text
    return pid


async def leave(team, pid: int) -> None:
    gone = await team["pa"].delete(f"/api/projects/{pid}/members/{team['editor_user'].id}")
    assert gone.status_code == 204, gone.text


async def test_tasks_i_finished_per_week(team, client, db, frozen_clock):
    """TEST-TT-065-01 verifies REQ-TT-065-01: my tasks by the week of their first done entry, this
    week and the 4 before it; others' tasks and hidden projects never count."""
    frozen_clock.value = NOW
    me, pid = team["editor_user"].id, team["project"]["id"]
    beta = await second_project(client, team)
    again = await task(db, pid, "2026-10-20T09:00:00", me, "done twice")
    await move(db, again, "Done", "2026-11-03T10:00:00")
    await move(db, again, "Todo", "2026-11-03T11:00:00")
    await move(db, again, "Done", "2026-11-04T09:00:00")  # still its first week, counted once
    earlier = await task(db, pid, "2026-10-01T09:00:00", me, "two weeks ago")
    await move(db, earlier, "Done", "2026-10-21T10:00:00")
    old = await task(db, pid, "2026-09-01T09:00:00", me, "six weeks ago")
    await move(db, old, "Done", "2026-09-22T10:00:00")
    theirs = await task(db, pid, "2026-10-20T09:00:00", team["pa_user"].id, "theirs")
    await move(db, theirs, "Done", "2026-11-03T10:00:00")
    hidden = await task(db, beta, "2026-10-20T09:00:00", me, "hidden")
    await move(db, hidden, "Done", "2026-11-03T10:00:00")
    await db.commit()

    seen = (await home(team["editor"]))["numbers"]
    weeks = {w["week"]: titles(w["tasks"]) for w in seen["weeks"]}
    assert list(weeks) == WEEKS
    assert weeks["2026-11-02"] == ["done twice", "hidden"] or weeks["2026-11-02"] == [
        "hidden",
        "done twice",
    ]
    assert weeks["2026-10-19"] == ["two weeks ago"]
    assert sum(len(t) for t in weeks.values()) == 3  # six weeks ago and theirs: nowhere
    row = next(r for r in seen["weeks"][-1]["tasks"] if r["task"]["title"] == "done twice")
    assert row["at"].startswith("2026-11-03T10:00:00")  # the first done entry
    assert row["task"]["key"].startswith(team["project"]["key"])
    assert row["task"]["board_slug"] == "board"

    await leave(team, beta)
    weeks = {
        w["week"]: titles(w["tasks"]) for w in (await home(team["editor"]))["numbers"]["weeks"]
    }
    assert weeks["2026-11-02"] == ["done twice"]  # the project I left drops out at once


async def test_my_lead_time(team, db, frozen_clock):
    """TEST-TT-065-02 verifies REQ-TT-065-02: Analytics' median and p85 lead time over my tasks first
    done in the last 30 days."""
    frozen_clock.value = NOW
    me, pid = team["editor_user"].id, team["project"]["id"]
    assert (await home(team["editor"]))["numbers"]["lead"] == {
        "median_days": None,
        "p85_days": None,
        "tasks": [],
    }
    short = await task(db, pid, "2026-11-01T12:00:00", me, "two days")
    await move(db, short, "Done", "2026-11-03T12:00:00")
    long = await task(db, pid, "2026-10-30T12:00:00", me, "four days")
    await move(db, long, "Done", "2026-11-03T12:00:00")
    before = await task(db, pid, "2026-09-01T12:00:00", me, "before the window")
    await move(db, before, "Done", "2026-10-05T12:00:00")
    theirs = await task(db, pid, "2026-09-01T12:00:00", team["pa_user"].id, "theirs")
    await move(db, theirs, "Done", "2026-11-03T12:00:00")
    await db.commit()

    lead = (await home(team["editor"]))["numbers"]["lead"]
    assert lead["median_days"] == 3.0
    assert lead["p85_days"] == 3.7  # Analytics' percentile: 2 + (4 - 2) * 0.85
    assert sorted(titles(lead["tasks"])) == ["four days", "two days"]


async def idea(c, pid: int, title: str) -> dict:
    r = await c.post("/api/ideas", json={"project_id": pid, "title": title})
    assert r.status_code == 201, r.text
    return r.json()


async def test_my_ideas_that_became_tasks(team, client, db):
    """TEST-TT-065-03 verifies REQ-TT-065-03: my ideas promoted in the last 30 days, with their tasks
    done; not others' ideas, open ones, older promotions or hidden projects."""
    ed, pid = team["editor"], team["project"]["id"]
    beta = await second_project(client, team)
    board = team["board"]
    mine = await idea(ed, pid, "mine")
    r = await ed.post(
        f"/api/ideas/{mine['id']}/promote",
        json={"board_id": team["board_id"], "titles": ["one", "two"]},
    )
    assert r.status_code == 200, r.text
    one = next(t for t in r.json() if t["title"] == "one")
    done = next(c["id"] for c in board["columns"] if c["name"] == "Done")
    r = await ed.post(f"/api/tasks/{one['id']}/move", json={"column_id": done})
    assert r.status_code == 200, r.text
    theirs = await idea(team["pa"], pid, "theirs")
    r = await team["pa"].post(
        f"/api/ideas/{theirs['id']}/promote", json={"board_id": team["board_id"]}
    )
    assert r.status_code == 200, r.text
    await idea(ed, pid, "still open")
    old = await idea(ed, pid, "promoted long ago")
    r = await ed.patch(f"/api/ideas/{old['id']}", json={"status": "promoted"})
    assert r.status_code == 200, r.text
    await log(db, "idea", old["id"], "promoted", "2026-01-01T09:00:00")
    hidden = await idea(ed, beta, "hidden")
    beta_board = (await team["pa"].get(f"/api/projects/{beta}/boards")).json()[0]["id"]
    r = await ed.post(f"/api/ideas/{hidden['id']}/promote", json={"board_id": beta_board})
    assert r.status_code == 200, r.text
    await db.commit()

    got = (await home(ed))["numbers"]["ideas"]
    assert {i["title"] for i in got} == {"mine", "hidden"}
    row = next(i for i in got if i["title"] == "mine")
    assert (row["task_count"], row["tasks_done"]) == (2, 1)
    await leave(team, beta)
    assert [i["title"] for i in (await home(ed))["numbers"]["ideas"]] == ["mine"]


async def test_my_open_ideas(team, client):
    """TEST-TT-065-04 verifies REQ-TT-065-04: at most 5 of my new or exploring ideas, newest first,
    and the total; not others', discarded or hidden ones."""
    ed, pid = team["editor"], team["project"]["id"]
    beta = await second_project(client, team)
    made = [await idea(ed, pid, f"idea {n}") for n in range(6)]
    r = await ed.patch(f"/api/ideas/{made[0]['id']}", json={"status": "exploring"})
    assert r.status_code == 200, r.text
    gone = await idea(ed, pid, "discarded")
    await ed.patch(f"/api/ideas/{gone['id']}", json={"status": "discarded"})
    await idea(team["pa"], pid, "theirs")
    await idea(ed, beta, "in beta")

    block = (await home(ed))["ideas_and_claude"]
    assert block["open_ideas"] == 7
    assert [i["title"] for i in block["ideas"]] == [
        "in beta",
        "idea 5",
        "idea 4",
        "idea 3",
        "idea 2",
    ]
    assert all(i["inventor"] == "the.editor" for i in block["ideas"])
    await leave(team, beta)
    block = (await home(ed))["ideas_and_claude"]
    assert block["open_ideas"] == 6
    assert block["ideas"][0]["title"] == "idea 5"
    assert (await home(team["reviewer"]))["ideas_and_claude"] == {
        "ideas": [],
        "open_ideas": 0,
        "sessions": [],
    }


async def session(c, external: str, pid: int | None, **extra) -> dict:
    body = {"external_session_id": external, "project_id": pid, **extra}
    r = await c.post("/api/sessions", json=body)
    assert r.status_code == 201, r.text
    return r.json()


async def test_what_claude_is_running_for_me(team, client, frozen_clock):
    """TEST-TT-065-05 verifies REQ-TT-065-05: my open sessions with their open agents, at most 5,
    newest first; never ended ones, never anyone else's (not even for an application admin)."""
    frozen_clock.value = datetime.now(UTC)
    ed, pid = team["editor"], team["project"]["id"]
    parent = await session(ed, "mine", pid, git_branch="fix/tt-1", title="Fixing")
    frozen_clock.advance(minutes=1)
    await session(ed, "agent", None, parent_session_id="mine", agent_type="general-purpose")
    frozen_clock.advance(minutes=1)
    await session(ed, "ended", pid)
    r = await ed.post("/api/sessions/ended/end", json={})
    assert r.status_code == 200, r.text
    frozen_clock.advance(minutes=1)
    await session(client, "admins", None, title="admin")  # the application admin's own
    frozen_clock.advance(minutes=1)
    for n in range(5):
        await session(ed, f"more-{n}", pid)
        frozen_clock.advance(minutes=1)

    shown = (await home(ed))["ideas_and_claude"]["sessions"]
    assert len(shown) == 5  # the 5 newest win
    assert parent["id"] not in [s["id"] for s in shown]
    assert [s["id"] for s in shown] == sorted((s["id"] for s in shown), reverse=True)

    for n in range(5):
        r = await ed.post(f"/api/sessions/more-{n}/end", json={})
        assert r.status_code == 200, r.text
    shown = (await home(ed))["ideas_and_claude"]["sessions"]
    assert [s["id"] for s in shown] == [parent["id"]]
    top = shown[0]
    assert top["git_branch"] == "fix/tt-1" and top["title"] == "Fixing"
    assert top["project_slug"] == team["project"]["slug"]
    assert top["project_name"] == team["project"]["name"]
    assert [a["agent_type"] for a in top["agents"]] == ["general-purpose"]
    assert top["agents"][0]["project_slug"] == team["project"]["slug"]  # the parent's project
    admins = (await home(client))["ideas_and_claude"]["sessions"]
    assert [s["title"] for s in admins] == ["admin"]  # their own only, not the editor's
    assert (await home(team["pa"]))["ideas_and_claude"]["sessions"] == []


async def test_claude_reads_the_later_blocks(team, frozen_clock):
    """TEST-TT-065-06 verifies REQ-TT-065-06: `get_home` gives the same blocks as the REST route."""
    frozen_clock.value = datetime.now(UTC)
    pid = team["project"]["id"]
    await idea(team["editor"], pid, "an idea")
    await session(team["editor"], "running", pid, git_branch="main")
    rest = await home(team["editor"])
    with acting_as(team["editor_user"]):
        got = payload(await call("get_home"))
    assert got["numbers"] == rest["numbers"]
    assert got["ideas_and_claude"] == rest["ideas_and_claude"]
    assert got["ideas_and_claude"]["open_ideas"] == 1
    assert len(got["ideas_and_claude"]["sessions"]) == 1
