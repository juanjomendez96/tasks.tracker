"""TT-041: one assignee per task, someone who may write on its board."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import a_task, team  # noqa: F401  (fixture)

REFUSED = "cannot be assigned"


async def _assign(team, task, user_id, who="editor"):
    return await team[who].patch(f"/api/tasks/{task['id']}", json={"assignee_id": user_id})


async def test_only_writers_of_the_board_can_be_assigned(team, client, as_user, make_user):
    """TEST-TT-041-01 verifies REQ-TT-041-01: editors and admins of the board, enabled; everyone
    else, an unknown id and a board override below editor get the same 422."""
    task = await a_task(team)
    ok = await _assign(team, task, team["editor_user"].id)
    assert ok.status_code == 200, ok.text
    assert ok.json()["assignee"] == "the.editor"
    assert ok.json()["assignee_id"] == team["editor_user"].id
    assert (await _assign(team, task, team["pa_user"].id)).json()["assignee"] == "the.pa"
    cleared = await _assign(team, task, None)
    assert cleared.status_code == 200 and cleared.json()["assignee"] is None

    app_auditor = (await team["app_auditor"].get("/api/auth/me")).json()["id"]
    for user_id in (
        team["reviewer_user"].id,
        team["auditor_user"].id,
        team["outsider_user"].id,
        app_auditor,
        99999,
    ):
        r = await _assign(team, task, user_id)
        assert r.status_code == 422, (user_id, r.text)
        assert REFUSED in r.json()["detail"]
        assert "99999" not in r.json()["detail"]

    created = await team["editor"].post(
        "/api/tasks",
        json={
            "project_id": team["project"]["id"],
            "title": "for pa",
            "assignee_id": team["pa_user"].id,
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["assignee"] == "the.pa"
    refused = await team["editor"].post(
        "/api/tasks",
        json={
            "project_id": team["project"]["id"],
            "title": "x",
            "assignee_id": team["reviewer_user"].id,
        },
    )
    assert refused.status_code == 422

    # A disabled account cannot be assigned.
    temp = await make_user("the.temp", "user")
    added = await team["pa"].post(
        f"/api/projects/{team['project']['id']}/members",
        json={"username": "the.temp", "role": "editor"},
    )
    assert added.status_code == 201
    assert (await _assign(team, task, temp.id)).status_code == 200
    await client.patch(f"/api/users/{temp.id}", json={"disabled": True})
    assert (await _assign(team, task, None)).status_code == 200
    assert (await _assign(team, task, temp.id)).status_code == 422

    # A board override below editor makes a project editor not assignable on that board.
    over = await team["pa"].put(
        f"/api/boards/{team['board_id']}/members/{team['editor_user'].id}",
        json={"role": "reviewer"},
    )
    assert over.status_code == 204, over.text
    assert (await _assign(team, task, team["editor_user"].id, who="pa")).status_code == 422

    # On a personal project only its owner.
    owner = team["editor"]
    personal = (await owner.get("/api/me/personal")).json()
    mine = (
        await owner.post("/api/tasks", json={"project_id": personal["id"], "title": "m"})
    ).json()
    me_id = team["editor_user"].id
    assert (await owner.patch(f"/api/tasks/{mine['id']}", json={"assignee_id": me_id})).json()[
        "assignee"
    ] == "the.editor"
    nope = await owner.patch(
        f"/api/tasks/{mine['id']}", json={"assignee_id": team["reviewer_user"].id}
    )
    assert nope.status_code == 422


async def test_each_assignment_is_in_the_history(team):
    """TEST-TT-041-02 verifies REQ-TT-041-02: one `assigned` row per real change."""
    task = await a_task(team)
    await _assign(team, task, team["editor_user"].id)
    await _assign(team, task, team["editor_user"].id)  # the same again: no change
    await _assign(team, task, team["pa_user"].id)
    await _assign(team, task, None)
    await _assign(team, task, None)
    history = (await team["editor"].get(f"/api/tasks/{task['id']}/activity")).json()
    assigned = [e["summary"] for e in history if e["action"] == "assigned"]
    assert assigned == ["Unassigned", "Assigned to the.pa", "Assigned to the.editor"]
    assert all(e["actor_name"] == "the.editor" for e in history if e["action"] == "assigned")


async def test_an_assignee_who_loses_access_stays_assigned(team):
    """TEST-TT-041-03 verifies REQ-TT-041-03: kept, with assignee_access false."""
    task = await a_task(team)
    await _assign(team, task, team["editor_user"].id)
    got = (await team["pa"].get(f"/api/tasks/{task['id']}")).json()
    assert got["assignee"] == "the.editor" and got["assignee_access"] is True

    pid = team["project"]["id"]
    gone = await team["pa"].delete(f"/api/projects/{pid}/members/{team['editor_user'].id}")
    assert gone.status_code == 204
    got = (await team["pa"].get(f"/api/tasks/{task['id']}")).json()
    assert got["assignee"] == "the.editor" and got["assignee_access"] is False
    view = (await team["pa"].get(f"/api/projects/{pid}/boards/board")).json()
    card = next(t for c in view["columns"] for t in c["tasks"] if t["id"] == task["id"])
    assert card["assignee"] == "the.editor" and card["assignee_access"] is False


async def test_the_board_lists_who_can_be_assigned(team):
    """TEST-TT-041-04 verifies REQ-TT-041-04: the writers of that board, for anyone who reads it."""
    url = f"/api/boards/{team['board_id']}/assignees"
    listed = await team["reviewer"].get(url)
    assert listed.status_code == 200, listed.text
    assert [u["username"] for u in listed.json()] == ["the.editor", "the.pa"]
    assert (await team["outsider"].get(url)).status_code == 404

    owner = team["outsider"]
    personal = (await owner.get("/api/me/personal")).json()
    board = (await owner.get(f"/api/projects/{personal['id']}/boards")).json()[0]
    mine = await owner.get(f"/api/boards/{board['id']}/assignees")
    assert [u["username"] for u in mine.json()] == ["the.outsider"]
    assert (await team["pa"].get(f"/api/boards/{board['id']}/assignees")).status_code == 404


async def test_claude_assigns_and_searches_by_assignee(team):
    """TEST-TT-041-05 verifies REQ-TT-041-05: a username, "me" or "" over MCP, the same rule."""
    task = await a_task(team)
    other = await a_task(team, title="other")
    with acting_as(team["editor_user"]):
        got = payload(await call("update_task", task_id=task["key"], assignee="me"))
        assert got["assignee"] == "the.editor"
        got = payload(await call("update_task", task_id=task["key"], assignee="the.pa"))
        assert got["assignee"] == "the.pa"
        for nobody in ("the.reviewer", "no.such.person"):
            with pytest.raises(ToolError, match=REFUSED):
                await call("update_task", task_id=task["key"], assignee=nobody)
        made = payload(
            await call("create_task", project=team["project"]["slug"], title="n", assignee="me")
        )
        assert made["assignee"] == "the.editor"

        mine = payload(await call("search_tasks", assignee="me"))
        assert [t["id"] for t in mine] == [made["id"]]
        pas = payload(await call("search_tasks", assignee="the.pa"))
        assert [t["id"] for t in pas] == [task["id"]]
        nobody = payload(
            await call("search_tasks", project=team["project"]["slug"], assignee="none")
        )
        assert [t["id"] for t in nobody] == [other["id"]]

        cleared = payload(await call("update_task", task_id=task["key"], assignee=""))
        assert cleared["assignee"] is None
