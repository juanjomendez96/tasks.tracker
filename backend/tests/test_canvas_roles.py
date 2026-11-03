"""The canvas and the project roles of TT-007: who may read, comment and change."""

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from app.mcp_server import current_principal
from app.services.principal import Principal
from tests import test_permissions
from tests.mcp_helpers import call, payload
from tests.test_canvas import GROUP, NOTE

team = test_permissions.team  # a project with a member of every role


async def seeded(team):
    """A note, a group and a note comment made by the project admin."""
    pid = team["project"]["id"]
    n = (await team["pa"].post(f"/api/projects/{pid}/notes", json=NOTE)).json()
    g = (await team["pa"].post(f"/api/projects/{pid}/note-groups", json=GROUP)).json()
    c = (await team["pa"].post(f"/api/notes/{n['id']}/comments", json={"body": "first"})).json()
    return n, g, c


def writes(team, n, g):
    """Every request that changes a note or a group (client-independent)."""
    pid, board = team["project"]["id"], team["board_id"]
    return [
        ("post", f"/api/projects/{pid}/notes", NOTE),
        ("patch", f"/api/notes/{n['id']}", {"x": 5}),
        ("delete", f"/api/notes/{n['id']}", None),
        ("post", f"/api/projects/{pid}/note-groups", GROUP),
        ("patch", f"/api/note-groups/{g['id']}", {"x": 5}),
        ("delete", f"/api/note-groups/{g['id']}", None),
        ("post", f"/api/notes/{n['id']}/to-idea", {}),
        ("post", f"/api/notes/{n['id']}/to-task", {"board": board}),
    ]


async def send(c, method, url, body):
    kwargs = {} if body is None else {"json": body}
    return await getattr(c, method)(url, **kwargs)


async def test_roles_decide_who_changes_comments_and_reads(team):
    """TEST-TT-011-16 verifies REQ-TT-011-21 and REQ-TT-011-23: the role matrix."""
    n, g, c = await seeded(team)
    pid = team["project"]["id"]
    for who in ("pa", "editor", "reviewer", "auditor"):
        seen = await team[who].get(f"/api/projects/{pid}/canvas")
        assert seen.status_code == 200, who
        assert [x["id"] for x in seen.json()["notes"]] == [n["id"]]
        assert [x["id"] for x in seen.json()["groups"]] == [g["id"]]
        assert (await team[who].get(f"/api/notes/{n['id']}/comments")).status_code == 200
    seen = await team["app_auditor"].get(f"/api/projects/{pid}/canvas")
    assert (
        seen.status_code == 200 and len(seen.json()["notes"]) == 1
    )  # an application auditor reads
    for who in ("reviewer", "auditor", "app_auditor"):
        for method, url, body in writes(team, n, g):
            refused = await send(team[who], method, url, body)
            assert refused.status_code == 403, (who, method, url, refused.status_code)
    # nothing changed
    now = (await team["pa"].get(f"/api/projects/{pid}/canvas")).json()
    assert [x["x"] for x in now["notes"]] == [NOTE["x"]] and len(now["groups"]) == 1
    # reviewers comment (but cannot delete); auditors cannot comment
    mine = await team["reviewer"].post(
        f"/api/notes/{n['id']}/comments", json={"body": "looks good"}
    )
    assert mine.status_code == 201
    assert (await team["reviewer"].delete(f"/api/comments/{mine.json()['id']}")).status_code == 403
    for who in ("auditor", "app_auditor"):
        no = await team[who].post(f"/api/notes/{n['id']}/comments", json={"body": "x"})
        assert no.status_code == 403
    # admins and editors change everything
    for who in ("editor", "pa"):
        assert (await team[who].post(f"/api/projects/{pid}/notes", json=NOTE)).status_code == 201
        assert (await team[who].patch(f"/api/notes/{n['id']}", json={"x": 7})).status_code == 200
        assert (
            await team[who].post(f"/api/projects/{pid}/note-groups", json=GROUP)
        ).status_code == 201
        assert (await team[who].post(f"/api/notes/{n['id']}/to-idea", json={})).status_code == 201
        task = await team[who].post(
            f"/api/notes/{n['id']}/to-task", json={"board": team["board_id"]}
        )
        assert task.status_code == 201
        assert (
            await team[who].post(f"/api/notes/{n['id']}/comments", json={"body": "ok"})
        ).status_code == 201
    assert (await team["editor"].delete(f"/api/comments/{c['id']}")).status_code == 204
    assert (await team["editor"].delete(f"/api/note-groups/{g['id']}")).status_code == 204
    assert (await team["editor"].delete(f"/api/notes/{n['id']}")).status_code == 204


async def test_non_members_get_not_found_everywhere(team, client):
    """TEST-TT-011-17 verifies REQ-TT-011-22 and REQ-TT-011-31: 404, not 403, for outsiders."""
    n, g, c = await seeded(team)
    pid = team["project"]["id"]
    for who in ("outsider", "client"):  # `client` is an application admin, no member of anything
        who_client = client if who == "client" else team[who]
        assert (await who_client.get(f"/api/projects/{pid}/canvas")).status_code == 404
        assert (await who_client.get(f"/api/notes/{n['id']}/comments")).status_code == 404
        for method, url, body in [
            *writes(team, n, g),
            ("post", f"/api/notes/{n['id']}/comments", {"body": "x"}),
            ("delete", f"/api/comments/{c['id']}", None),
        ]:
            r = await send(who_client, method, url, body)
            assert r.status_code == 404, (who, method, url, r.status_code)


async def test_a_path_id_of_another_project_is_not_found(team, client):
    """TEST-TT-011-17 verifies REQ-TT-011-31: a note of a project you cannot see is a 404."""
    other = (
        await client.post(
            "/api/projects", json={"name": "Beta", "first_admin_username": "the.outsider"}
        )
    ).json()
    foreign = (await team["outsider"].post(f"/api/projects/{other['id']}/notes", json=NOTE)).json()
    for who in ("pa", "editor"):
        assert (
            await team[who].patch(f"/api/notes/{foreign['id']}", json={"x": 1})
        ).status_code == 404
        assert (await team[who].delete(f"/api/notes/{foreign['id']}")).status_code == 404
        assert (await team[who].get(f"/api/notes/{foreign['id']}/comments")).status_code == 404


async def test_canvases_do_not_mix_projects(team, client):
    """TEST-TT-011-18 verifies REQ-TT-011-23 and REQ-TT-011-24: a canvas holds its own project."""
    n, _g, _ = await seeded(team)
    other = (
        await client.post(
            "/api/projects", json={"name": "Beta", "first_admin_username": "the.outsider"}
        )
    ).json()
    mine = (await team["outsider"].post(f"/api/projects/{other['id']}/notes", json=NOTE)).json()
    here = (await team["pa"].get(f"/api/projects/{team['project']['id']}/canvas")).json()
    there = (await team["outsider"].get(f"/api/projects/{other['id']}/canvas")).json()
    assert [x["id"] for x in here["notes"]] == [n["id"]]
    assert [x["id"] for x in there["notes"]] == [mine["id"]] and there["groups"] == []
    assert all(x["project_id"] == team["project"]["id"] for x in [*here["notes"], *here["groups"]])


async def test_two_saves_of_one_field_keep_the_last_and_other_fields_both_stay(team):
    """TEST-TT-011-19 verifies REQ-TT-011-25: last write wins with no conflict error."""
    n, _, _ = await seeded(team)
    first = await team["pa"].patch(f"/api/notes/{n['id']}", json={"x": 10, "text": "from admin"})
    second = await team["editor"].patch(f"/api/notes/{n['id']}", json={"x": 20})
    assert first.status_code == second.status_code == 200
    third = await team["pa"].patch(f"/api/notes/{n['id']}", json={"color": "pink"})
    assert third.status_code == 200
    now = (await team["reviewer"].get(f"/api/projects/{team['project']['id']}/canvas")).json()
    got = now["notes"][0]
    assert (got["x"], got["text"], got["color"]) == (20, "from admin", "pink")


# --- MCP -----------------------------------------------------------------------------
async def as_member(team, who):
    user = team[f"{who}_user"]
    return current_principal.set(Principal(user.id, user.username, "user", "claude"))


async def test_the_four_tools_work_and_write_as_claude(client, claude_acts_as_the_admin):
    """TEST-TT-011-21 and TEST-TT-011-12 verify REQ-TT-011-26 and REQ-TT-011-17."""
    project = (await client.post("/api/projects", json={"name": "Alpha"})).json()
    mine = (await client.post(f"/api/projects/{project['id']}/notes", json=NOTE)).json()
    assert mine["author"] == "user"
    added = payload(await call("add_note", project="alpha", text="Idea from Claude", color="blue"))
    assert added["author"] == "claude" and added["color"] == "blue" and added["x"] == 0
    assert (
        added["author_name"] == client.username
    )  # Claude acts for the token's owner (REQ-TT-011-17)
    assert mine["author_name"] == client.username
    assert added["y"] == NOTE["y"] + NOTE["height"] + 20  # the next free slot, below the others
    g = (await client.post(f"/api/projects/{project['id']}/note-groups", json=GROUP)).json()
    updated = payload(
        await call("update_note", note=added["id"], text="Edited", group=g["id"], x=10, y=11)
    )
    assert (updated["text"], updated["group_id"], updated["x"], updated["y"]) == (
        "Edited",
        g["id"],
        10,
        11,
    )
    assert updated["author"] == "claude"  # the author does not change
    ungrouped = payload(await call("update_note", note=added["id"], group=0))
    assert ungrouped["group_id"] is None
    listed = payload(await call("list_notes", project="alpha"))
    api = (await client.get(f"/api/projects/{project['id']}/canvas")).json()["notes"]
    assert [n["id"] for n in listed] == [n["id"] for n in api]
    assert {n["author"] for n in listed} == {"user", "claude"}
    idea = payload(await call("note_to_idea", note=added["id"]))
    assert idea["title"] == "Edited" and idea["id"]
    assert (await client.get(f"/api/ideas/{idea['id']}")).status_code == 200
    with pytest.raises(ToolError, match="not found"):
        await call("list_notes", project="nope")
    with pytest.raises(ToolError, match="must not be empty|at least 1"):
        await call("add_note", project="alpha", text="  ")


async def test_the_tools_refuse_a_caller_without_the_role(team):
    """TEST-TT-011-21 and TEST-TT-011-17 verify REQ-TT-011-26 and REQ-TT-011-22."""
    n, _g, _ = await seeded(team)
    pid = str(team["project"]["id"])
    token = await as_member(team, "reviewer")
    try:
        assert len(payload(await call("list_notes", project=pid))) == 1
        for tool, args in [
            ("add_note", {"project": pid, "text": "x"}),
            ("update_note", {"note": n["id"], "text": "x"}),
            ("note_to_idea", {"note": n["id"]}),
        ]:
            with pytest.raises(ToolError, match="role"):
                await call(tool, **args)
    finally:
        current_principal.reset(token)
    token = await as_member(team, "outsider")
    try:
        for tool, args in [
            ("list_notes", {"project": pid}),
            ("add_note", {"project": pid, "text": "x"}),
            ("update_note", {"note": n["id"], "text": "x"}),
            ("note_to_idea", {"note": n["id"]}),
        ]:
            with pytest.raises(ToolError, match="not found"):
                await call(tool, **args)
    finally:
        current_principal.reset(token)
