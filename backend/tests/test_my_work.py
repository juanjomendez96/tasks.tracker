"""TT-041: My work, every task assigned to me where I can see it plus my personal tasks."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

from datetime import UTC, datetime, timedelta

import pytest

from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import a_task, team  # noqa: F401  (fixture)


@pytest.fixture
async def work(team):
    """The editor's work: open and done tasks assigned to them in Alpha, one assigned to someone
    else, open and done personal tasks, and someone else's personal task."""
    me, pa = team["editor_user"].id, team["pa_user"].id
    ed = team["editor"]
    today = datetime.now(UTC).date()

    async def made(title, assignee=None, due=None, project=None, who="editor"):
        body = {"project_id": project or team["project"]["id"], "title": title}
        if assignee:
            body["assignee_id"] = assignee
        if due:
            body["due_date"] = due.isoformat()
        r = await team[who].post("/api/tasks", json=body)
        assert r.status_code == 201, r.text
        return r.json()

    personal = (await ed.get("/api/me/personal")).json()
    pview = (await ed.get(f"/api/projects/{personal['id']}/boards/board")).json()
    view = team["board"]
    w = {
        "mine": await made("mine", me, today - timedelta(days=1)),
        "mine_done": await made("mine done", me),
        "theirs": await made("theirs", pa),
        "unassigned": await made("unassigned"),
        "personal": await made("personal", None, today + timedelta(days=3), personal["id"]),
        "personal_later": await made("later", None, today + timedelta(days=30), personal["id"]),
        "personal_done": await made("personal done", None, None, personal["id"]),
        "personal_project": personal,
    }
    done = next(c for c in view["columns"] if c["is_done"])["id"]
    pdone = next(c for c in pview["columns"] if c["is_done"])["id"]
    for key, column in (("mine_done", done), ("personal_done", pdone)):
        r = await ed.post(f"/api/tasks/{w[key]['id']}/move", json={"column_id": column})
        assert r.status_code == 200, r.text
    # Someone else's personal task, assigned to nobody: never mine.
    other = (await team["pa"].get("/api/me/personal")).json()
    w["other_personal"] = await made("pa private", None, None, other["id"], who="pa")
    return w


def ids(answer) -> set[int]:
    return {t["id"] for t in answer["tasks"]}


async def test_my_work_lists_what_is_mine(team, work):
    """TEST-TT-041-12 verifies REQ-TT-041-12: assigned to me where I can see it, plus my
    personal tasks; status, project and due filters; boards with columns and can_write."""
    ed = team["editor"]
    w = work
    got = await ed.get("/api/me/tasks")
    assert got.status_code == 200, got.text
    body = got.json()
    open_ids = {w["mine"]["id"], w["personal"]["id"], w["personal_later"]["id"]}
    assert ids(body) == open_ids
    assert body["personal"]["id"] == w["personal_project"]["id"]
    boards = {b["project_id"]: b for b in body["boards"]}
    assert boards[team["project"]["id"]]["can_write"] is True
    assert boards[team["project"]["id"]]["personal"] is False
    assert boards[w["personal_project"]["id"]]["personal"] is True
    assert next(c["name"] for c in boards[team["project"]["id"]]["columns"]) == "Backlog"

    done = {w["mine_done"]["id"], w["personal_done"]["id"]}
    assert ids((await ed.get("/api/me/tasks?status=done")).json()) == done
    assert ids((await ed.get("/api/me/tasks?status=all")).json()) == open_ids | done
    alpha = team["project"]["slug"]
    assert ids((await ed.get(f"/api/me/tasks?project={alpha}")).json()) == {w["mine"]["id"]}
    assert ids((await ed.get("/api/me/tasks?project=personal")).json()) == {
        w["personal"]["id"],
        w["personal_later"]["id"],
    }
    assert ids((await ed.get("/api/me/tasks?due=overdue")).json()) == {w["mine"]["id"]}
    assert ids((await ed.get("/api/me/tasks?due=week")).json()) == {w["personal"]["id"]}
    assert ids((await ed.get("/api/me/tasks?due=later")).json()) == {w["personal_later"]["id"]}
    assert ids((await ed.get("/api/me/tasks?due=none&status=all")).json()) == done
    assert (await ed.get("/api/me/tasks?status=nope")).status_code == 422

    # Cards carry the usual annotations.
    link = await ed.post(
        f"/api/tasks/{w['mine']['id']}/links",
        json={"other_id": w["unassigned"]["id"], "kind": "blocked_by"},
    )
    assert link.status_code == 201, link.text
    mine = next(
        t for t in (await ed.get("/api/me/tasks")).json()["tasks"] if t["id"] == w["mine"]["id"]
    )
    assert mine["blocked"] is True and mine["link_count"] == 1

    # Demoted to reviewer: the task stays mine but I may not move it there.
    pid = team["project"]["id"]
    demoted = await team["pa"].patch(
        f"/api/projects/{pid}/members/{team['editor_user'].id}", json={"role": "reviewer"}
    )
    assert demoted.status_code == 204
    body = (await ed.get("/api/me/tasks")).json()
    assert {b["project_id"]: b for b in body["boards"]}[pid]["can_write"] is False
    assert w["mine"]["id"] in ids(body)

    # Removed from the project: its tasks are gone at once.
    gone = await team["pa"].delete(f"/api/projects/{pid}/members/{team['editor_user'].id}")
    assert gone.status_code == 204
    body = (await ed.get("/api/me/tasks?status=all")).json()
    assert ids(body) == {w["personal"]["id"], w["personal_later"]["id"], w["personal_done"]["id"]}
    assert pid not in [b["project_id"] for b in body["boards"]]


async def test_claude_lists_my_work(team, work):
    """TEST-TT-041-13 verifies REQ-TT-041-13: the same tasks over MCP, with where they are."""
    rest = (await team["editor"].get("/api/me/tasks")).json()
    with acting_as(team["editor_user"]):
        found = payload(await call("list_my_tasks"))
        assert {t["id"] for t in found} == ids(rest)
        mine = next(t for t in found if t["id"] == work["mine"]["id"])
        assert mine["project"] == team["project"]["slug"]
        assert mine["board"] == "Board" and mine["column"] == "Backlog"
        done = payload(await call("list_my_tasks", status="done"))
        assert {t["id"] for t in done} == {work["mine_done"]["id"], work["personal_done"]["id"]}
        personal = payload(await call("list_my_tasks", project="personal", due="later"))
        assert [t["id"] for t in personal] == [work["personal_later"]["id"]]
    with acting_as(team["pa_user"]):
        theirs = payload(await call("list_my_tasks"))
        assert work["mine"]["id"] not in {t["id"] for t in theirs}
        assert work["other_personal"]["id"] in {t["id"] for t in theirs}
