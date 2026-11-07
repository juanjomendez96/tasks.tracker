"""TT-064: Home, all of my work at a glance (`GET /api/me/home`, MCP `get_home`)."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

from datetime import UTC, date, datetime, timedelta

from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import team  # noqa: F401  (fixture)
from tests.test_tokens import bearer, new_token


def col(board: dict, name: str) -> int:
    return next(c["id"] for c in board["columns"] if c["name"] == name)


async def made(c, project_id: int, title: str, **extra) -> dict:
    body = {"project_id": project_id, "title": title}
    for key, value in extra.items():
        body[key] = value.isoformat() if isinstance(value, date) else value
    r = await c.post("/api/tasks", json=body)
    assert r.status_code == 201, r.text
    return r.json()


async def moved(c, task_id: int, column_id: int) -> None:
    r = await c.post(f"/api/tasks/{task_id}/move", json={"column_id": column_id})
    assert r.status_code == 200, r.text


async def home(c, tz: str = "UTC") -> dict:
    r = await c.get(f"/api/me/home?tz={tz}")
    assert r.status_code == 200, r.text
    return r.json()


def ids(tasks: list[dict]) -> set[int]:
    return {t["id"] for t in tasks}


def card(body: dict, project_id: int) -> dict | None:
    return next((p for p in body["projects"] if p["id"] == project_id), None)


async def test_highlights_of_my_open_tasks(team, frozen_clock):
    """TEST-TT-064-01 verifies REQ-TT-064-01: overdue, today, this week, in progress, blocked and
    blocking, from my open tasks only, on the caller's day."""
    frozen_clock.value = datetime.combine(datetime.now(UTC).date(), datetime.min.time(), UTC) + (
        timedelta(hours=12)
    )
    today = frozen_clock.value.date()
    ed, pa = team["editor"], team["pa"]
    me, pid, board = team["editor_user"].id, team["project"]["id"], team["board"]
    late = await made(pa, pid, "late", assignee_id=me, due_date=today - timedelta(days=1))
    now = await made(pa, pid, "today", assignee_id=me, due_date=today)
    soon = await made(pa, pid, "soon", assignee_id=me, due_date=today + timedelta(days=3))
    await made(pa, pid, "later", assignee_id=me, due_date=today + timedelta(days=30))
    going = await made(pa, pid, "going", assignee_id=me)
    await moved(pa, going["id"], col(board, "In Progress"))
    stuck = await made(pa, pid, "stuck", assignee_id=me)
    blocker = await made(pa, pid, "blocker")
    blocking = await made(pa, pid, "blocking", assignee_id=me)
    waiting = await made(pa, pid, "waiting")
    for source, target in ((blocker, stuck), (blocking, waiting)):
        r = await pa.post(
            f"/api/tasks/{source['id']}/links", json={"other_id": target["id"], "kind": "blocks"}
        )
        assert r.status_code == 201, r.text
    finished = await made(pa, pid, "finished", assignee_id=me, due_date=today - timedelta(days=1))
    await moved(pa, finished["id"], col(board, "Done"))
    await made(pa, pid, "theirs", assignee_id=team["pa_user"].id, due_date=today)
    personal = (await ed.get("/api/me/personal")).json()
    own = await made(ed, personal["id"], "own", due_date=today)
    other = (await pa.get("/api/me/personal")).json()
    await made(pa, other["id"], "not mine", due_date=today)

    h = (await home(ed))["highlights"]
    assert ids(h["overdue"]) == {late["id"]}
    assert ids(h["due_today"]) == {now["id"], own["id"]}
    assert ids(h["due_week"]) == {soon["id"]}
    assert ids(h["in_progress"]) == {going["id"]}
    assert ids(h["blocked"]) == {stuck["id"]}
    assert ids(h["blocking"]) == {blocking["id"]}
    first = h["overdue"][0]
    assert first == {
        "id": late["id"],
        "key": late["key"],
        "title": "late",
        "due_date": (today - timedelta(days=1)).isoformat(),
        "project_slug": team["project"]["slug"],
        "board_slug": "board",
    }
    assert {t["project_slug"] for t in h["due_today"]} == {
        team["project"]["slug"],
        personal["slug"],
    }

    # On Kiritimati (UTC+14) it is already tomorrow: today's tasks are overdue there.
    ahead = (await home(ed, "Pacific/Kiritimati"))["highlights"]
    assert ids(ahead["overdue"]) == {late["id"], now["id"], own["id"]}
    assert ahead["due_today"] == []
    assert (await ed.get("/api/me/home?tz=Nowhere/Land")).status_code == 422

    # Losing the project takes its tasks off at once.
    gone = await pa.delete(f"/api/projects/{pid}/members/{me}")
    assert gone.status_code == 204
    h = (await home(ed))["highlights"]
    assert ids(h["due_today"]) == {own["id"]}
    assert h["overdue"] == h["in_progress"] == h["blocked"] == h["blocking"] == []


async def test_my_tasks_carry_the_column_rules_refusals(team):
    """TEST-TT-064-02 verifies REQ-TT-064-02: the To do picker knows which columns refuse a task."""
    ed = team["editor"]
    personal = (await ed.get("/api/me/personal")).json()
    pboard = (await ed.get(f"/api/projects/{personal['id']}/boards/board")).json()
    done = col(pboard, "Done")
    task = await made(ed, personal["id"], "unassigned chore")
    rules = {"assignee": {"columns": [done], "value": None}}
    r = await ed.put(f"/api/boards/{pboard['board']['id']}/rules", json={"rules": rules})
    assert r.status_code == 200, r.text
    listed = next(
        t for t in (await ed.get("/api/me/tasks")).json()["tasks"] if t["id"] == task["id"]
    )
    assert listed["refused"] == {str(done): ["assign it to someone"]}
    board_view = (await ed.get(f"/api/projects/{personal['id']}/boards/board")).json()
    on_board = next(t for c in board_view["columns"] for t in c["tasks"] if t["id"] == task["id"])
    assert on_board["refused"] == listed["refused"]


async def test_one_card_per_project_i_am_a_member_of(team, client):
    """TEST-TT-064-04 verifies REQ-TT-064-04: a card per membership with role, open and mine; none
    for outsiders, application auditors, personal or archived projects."""
    pid, me = team["project"]["id"], team["editor_user"].id
    pa = team["pa"]
    await made(pa, pid, "open one", assignee_id=me)
    await made(pa, pid, "open two")
    done = await made(pa, pid, "done", assignee_id=me)
    await moved(pa, done["id"], col(team["board"], "Done"))

    body = await home(team["editor"])
    assert [p["id"] for p in body["projects"]] == [pid]  # no card for the personal project
    alpha = body["projects"][0]
    assert alpha["slug"] == team["project"]["slug"] and alpha["key"] == team["project"]["key"]
    assert alpha["name"] == "Alpha" and alpha["color"] == team["project"]["color"]
    assert alpha["my_role"] == "editor" and alpha["board_slug"] == "board"
    assert alpha["open_tasks"] == 2 and alpha["assigned_to_me"] == 1
    for who, role in (("pa", "admin"), ("reviewer", "reviewer"), ("auditor", "auditor")):
        assert card(await home(team[who]), pid)["my_role"] == role, who
    for who in ("outsider", "app_auditor"):
        assert (await home(team[who]))["projects"] == [], who
    assert (await home(client))["projects"] == []  # an application admin is a member of nothing

    beta = await client.post(
        "/api/projects", json={"name": "Beta", "first_admin_username": "the.editor"}
    )
    assert beta.status_code == 201, beta.text
    assert card(await home(team["editor"]), beta.json()["id"]) is not None
    r = await team["editor"].patch(f"/api/projects/{beta.json()['id']}", json={"archived": True})
    assert r.status_code == 200, r.text
    assert card(await home(team["editor"]), beta.json()["id"]) is None


async def test_admins_get_the_analytics_numbers(team):
    """TEST-TT-064-05 verifies REQ-TT-064-05: throughput, overdue and WIP as Analytics counts them,
    for project admins only."""
    pid, pa = team["project"]["id"], team["pa"]
    yesterday = datetime.now(UTC).date() - timedelta(days=1)
    await made(pa, pid, "late", due_date=yesterday)
    await made(pa, pid, "open")
    for title in ("one", "two"):
        t = await made(pa, pid, title)
        await moved(pa, t["id"], col(team["board"], "Done"))
    r = await pa.patch(f"/api/columns/{team['column']}", json={"wip_limit": 1})
    assert r.status_code == 200, r.text

    kpis = (await pa.get(f"/api/projects/{pid}/analytics?tz=UTC")).json()
    numbers = card(await home(pa), pid)["kpis"]
    assert numbers == {
        "period": 30,
        "throughput": kpis["throughput"]["total"],
        "overdue": kpis["overdue"]["count"],
        "wip": kpis["wip"]["total"],
        "wip_over_limit": kpis["wip"]["over_limit_count"],
    }
    assert numbers["throughput"] == 2 and numbers["overdue"] == 1 and numbers["wip_over_limit"] == 1
    assert numbers["wip"] == card(await home(pa), pid)["open_tasks"] == 2
    for who in ("editor", "reviewer", "auditor"):
        assert card(await home(team[who]), pid)["kpis"] is None, who


async def test_changes_since_my_last_visit(team, client):
    """TEST-TT-064-06 verifies REQ-TT-064-06: opening a board in the app is a visit; others' task
    changes after it are counted, mine are not; a token's board read is no visit."""
    ed, pa = team["editor"], team["pa"]
    pid = team["project"]["id"]
    task = await made(pa, pid, "watched")
    alpha = card(await home(ed), pid)
    assert alpha["last_seen"] is None and alpha["changed"] is None

    assert (await ed.get(f"/api/projects/{pid}/boards/board")).status_code == 200
    seen = card(await home(ed), pid)
    assert seen["last_seen"] is not None and seen["changed"] == 0

    r = await pa.patch(f"/api/tasks/{task['id']}", json={"title": "watched, renamed"})
    assert r.status_code == 200, r.text
    r = await ed.patch(f"/api/tasks/{task['id']}", json={"priority": "high"})
    assert r.status_code == 200, r.text
    assert card(await home(ed), pid)["changed"] == 1

    token = await new_token(ed)
    async with bearer(token["token"]) as api:
        assert (await api.get(f"/api/projects/{pid}/boards/board")).status_code == 200
    assert card(await home(ed), pid)["last_seen"] == seen["last_seen"]
    with acting_as(team["editor_user"]):
        payload(await call("get_board", project=team["project"]["slug"]))
    assert card(await home(ed), pid)["last_seen"] == seen["last_seen"]

    assert (await ed.get(f"/api/projects/{pid}/boards/board")).status_code == 200
    again = card(await home(ed), pid)
    assert again["last_seen"] > seen["last_seen"] and again["changed"] == 0

    # The preferences API neither shows nor takes the visits, and a theme change keeps them.
    prefs = await ed.get("/api/me/preferences")
    assert set(prefs.json()) == {"theme", "mode"}
    assert (await ed.patch("/api/me/preferences", json={"last_seen": {}})).status_code == 422
    assert (await ed.patch("/api/me/preferences", json={"theme": "ocean"})).status_code == 200
    assert card(await home(ed), pid)["last_seen"] == again["last_seen"]


async def test_recent_changes_on_my_tasks(team):
    """TEST-TT-064-07 verifies REQ-TT-064-07: others' changes to tasks assigned to me or created by
    me, newest first; not my own app changes, not other tasks, nothing after losing access."""
    ed, pa = team["editor"], team["pa"]
    me, pid = team["editor_user"].id, team["project"]["id"]
    mine = await made(pa, pid, "assigned to me", assignee_id=me)
    created = await made(ed, pid, "created by me")
    other = await made(pa, pid, "someone else's")
    await moved(pa, mine["id"], col(team["board"], "In Progress"))
    r = await pa.patch(f"/api/tasks/{created['id']}", json={"priority": "high"})
    assert r.status_code == 200, r.text
    await pa.patch(f"/api/tasks/{other['id']}", json={"priority": "high"})
    await ed.patch(f"/api/tasks/{mine['id']}", json={"priority": "low"})
    with acting_as(team["editor_user"]):
        payload(await call("update_task", task_id=created["id"], title="created by me, by Claude"))

    changes = (await home(ed))["changes"]
    seen = [(c["task"]["id"], c["actor"], c["summary"]) for c in changes]
    assert seen[0][:2] == (created["id"], "claude")
    assert (created["id"], "user", "Edited priority") in seen
    assert (mine["id"], "user", "Moved from Backlog to In Progress") in seen
    assert (mine["id"], "user", "Created the task") in seen
    assert other["id"] not in {c["task"]["id"] for c in changes}
    assert not any(c["actor"] == "user" and c["actor_name"] == "the.editor" for c in changes)
    first = changes[-1]
    assert set(first) == {"id", "action", "actor", "actor_name", "summary", "created_at", "task"}
    assert first["task"]["project_slug"] == team["project"]["slug"]
    assert first["task"]["board_slug"] == "board"
    assert [c["id"] for c in changes] == sorted((c["id"] for c in changes), reverse=True)

    gone = await pa.delete(f"/api/projects/{pid}/members/{me}")
    assert gone.status_code == 204
    assert (await home(ed))["changes"] == []


async def test_mentions_on_home(team):
    """TEST-TT-064-08 verifies REQ-TT-064-08: my latest mentions, as the notifications list has them."""
    task = await made(team["pa"], team["project"]["id"], "talk about it")
    r = await team["pa"].post(
        f"/api/tasks/{task['id']}/comments", json={"body": "@the.editor can you look?"}
    )
    assert r.status_code == 201, r.text
    mentions = (await home(team["editor"]))["mentions"]
    listed = (await team["editor"].get("/api/me/notifications")).json()["items"]
    assert mentions == listed[:5]
    assert [m["task"]["id"] for m in mentions] == [task["id"]]
    assert (await home(team["pa"]))["mentions"] == []
    assert (await home(team["reviewer"]))["mentions"] == []


async def test_claude_reads_my_home(team):
    """TEST-TT-064-09 verifies REQ-TT-064-09: `get_home` answers as the REST route does."""
    pid, me = team["project"]["id"], team["editor_user"].id
    await made(team["pa"], pid, "for me", assignee_id=me, due_date=datetime.now(UTC).date())
    rest = await home(team["editor"])
    with acting_as(team["editor_user"]):
        got = payload(await call("get_home"))
    assert got["highlights"] == rest["highlights"]
    assert got["projects"] == rest["projects"]
    assert got["changes"] == rest["changes"]
    assert card(got, pid)["last_seen"] is None  # reading Home is no visit either
    with acting_as(team["pa_user"]):
        theirs = payload(await call("get_home"))
    assert card(theirs, pid)["kpis"] is not None
    assert theirs["highlights"]["due_today"] == []
