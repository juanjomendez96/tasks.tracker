"""TT-047: an idea's inventor, someone who can see its project."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

import pytest
from mcp.server.mcpserver.exceptions import ToolError
from sqlalchemy import select

from app.models import ActivityLog
from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import team  # noqa: F401  (fixture)

REFUSED = "cannot be the inventor"


async def _idea(team, who="editor", **extra):
    r = await team[who].post(
        "/api/ideas", json={"project_id": team["project"]["id"], "title": "an idea", **extra}
    )
    assert r.status_code == 201, r.text
    return r.json()


async def _set(team, idea, user_id, who="editor"):
    return await team[who].patch(f"/api/ideas/{idea['id']}", json={"inventor_id": user_id})


async def test_the_creator_is_the_inventor_by_default(team):
    """TEST-TT-047-01 verifies REQ-TT-047-01: REST, MCP and a canvas note name the creator;
    an explicit null leaves it empty; another member can be named at once."""
    made = await _idea(team)
    assert made["inventor"] == "the.editor"
    assert made["inventor_id"] == team["editor_user"].id
    assert made["inventor_access"] is True
    listed = (await team["reviewer"].get(f"/api/ideas?project={team['project']['id']}")).json()
    assert [i["inventor"] for i in listed] == ["the.editor"]
    detail = (await team["reviewer"].get(f"/api/ideas/{made['id']}")).json()
    assert detail["inventor"] == "the.editor"

    assert (await _idea(team, inventor_id=None))["inventor"] is None
    assert (await _idea(team, inventor_id=team["reviewer_user"].id))["inventor"] == "the.reviewer"

    with acting_as(team["pa_user"]):
        got = payload(await call("add_idea", project=team["project"]["slug"], title="by claude"))
    assert got["inventor"] == "the.pa"

    note = await team["editor"].post(
        f"/api/projects/{team['project']['id']}/notes", json={"text": "from a note"}
    )
    assert note.status_code == 201, note.text
    from_note = await team["editor"].post(f"/api/notes/{note.json()['id']}/to-idea", json={})
    assert from_note.status_code in (200, 201), from_note.text
    assert from_note.json()["inventor"] == "the.editor"


async def test_only_members_of_the_project_can_be_the_inventor(team, client, make_user):
    """TEST-TT-047-02 verifies REQ-TT-047-02: members of every role; everyone else, a disabled
    account and an unknown id get the same 422; null clears; a reviewer cannot change it."""
    idea = await _idea(team)
    for name in ("pa", "reviewer", "auditor", "editor"):
        r = await _set(team, idea, team[f"{name}_user"].id)
        assert r.status_code == 200, r.text
        assert r.json()["inventor"] == f"the.{name}"
    cleared = await _set(team, idea, None)
    assert cleared.status_code == 200 and cleared.json()["inventor"] is None

    app_auditor = (await team["app_auditor"].get("/api/auth/me")).json()["id"]
    for user_id in (team["outsider_user"].id, app_auditor, 99999):
        r = await _set(team, idea, user_id)
        assert r.status_code == 422, (user_id, r.text)
        assert REFUSED in r.json()["detail"]
        assert "99999" not in r.json()["detail"]
    refused = await team["editor"].post(
        "/api/ideas",
        json={
            "project_id": team["project"]["id"],
            "title": "x",
            "inventor_id": team["outsider_user"].id,
        },
    )
    assert refused.status_code == 422 and REFUSED in refused.json()["detail"]

    temp = await make_user("the.temp", "user")
    added = await team["pa"].post(
        f"/api/projects/{team['project']['id']}/members",
        json={"username": "the.temp", "role": "reviewer"},
    )
    assert added.status_code == 201
    await client.patch(f"/api/users/{temp.id}", json={"disabled": True})
    r = await _set(team, idea, temp.id)
    assert r.status_code == 422 and REFUSED in r.json()["detail"]

    assert (await _set(team, idea, team["pa_user"].id, who="reviewer")).status_code == 403

    owner = team["editor"]
    personal = (await owner.get("/api/me/personal")).json()
    mine = await owner.post("/api/ideas", json={"project_id": personal["id"], "title": "m"})
    assert mine.json()["inventor"] == "the.editor"
    nope = await owner.patch(
        f"/api/ideas/{mine.json()['id']}", json={"inventor_id": team["pa_user"].id}
    )
    assert nope.status_code == 422 and REFUSED in nope.json()["detail"]


async def test_each_change_of_inventor_is_recorded(team, db):
    """TEST-TT-047-03 verifies REQ-TT-047-03: one `inventor_changed` row per real change, naming
    the new inventor and who changed it; the project activity lists them."""
    idea = await _idea(team)
    await _set(team, idea, team["editor_user"].id)  # the same again: no change
    await _set(team, idea, team["pa_user"].id)
    await _set(team, idea, None)
    await _set(team, idea, None)
    rows = (
        await db.scalars(
            select(ActivityLog)
            .where(
                ActivityLog.entity_type == "idea",
                ActivityLog.entity_id == idea["id"],
                ActivityLog.action == "inventor_changed",
            )
            .order_by(ActivityLog.id)
        )
    ).all()
    assert [r.payload for r in rows] == [
        {"inventor": "the.editor"},
        {"inventor": "the.pa"},
        {"inventor": None},
    ]
    assert {r.actor_user_id for r in rows} == {team["editor_user"].id}
    activity = (await team["pa"].get(f"/api/projects/{team['project']['id']}/activity")).json()
    assert len([a for a in activity if a["action"] == "inventor_changed"]) == 3


async def test_an_inventor_who_loses_access_stays(team):
    """TEST-TT-047-04 verifies REQ-TT-047-04: kept, with inventor_access false."""
    idea = await _idea(team, inventor_id=team["reviewer_user"].id)
    pid = team["project"]["id"]
    gone = await team["pa"].delete(f"/api/projects/{pid}/members/{team['reviewer_user'].id}")
    assert gone.status_code == 204
    got = (await team["pa"].get(f"/api/ideas/{idea['id']}")).json()
    assert got["inventor"] == "the.reviewer" and got["inventor_access"] is False
    listed = (await team["pa"].get(f"/api/ideas?project={pid}")).json()
    assert listed[0]["inventor"] == "the.reviewer" and listed[0]["inventor_access"] is False
    mine = (await team["pa"].get(f"/api/ideas/{(await _idea(team))['id']}")).json()
    assert mine["inventor_access"] is True


async def test_the_idea_lists_who_can_be_the_inventor(team, client, make_user):
    """TEST-TT-047-05 verifies REQ-TT-047-05: every member, enabled, for anyone who reads it."""
    idea = await _idea(team)
    temp = await make_user("the.temp", "user")
    await team["pa"].post(
        f"/api/projects/{team['project']['id']}/members",
        json={"username": "the.temp", "role": "auditor"},
    )
    await client.patch(f"/api/users/{temp.id}", json={"disabled": True})
    url = f"/api/ideas/{idea['id']}/inventors"
    listed = await team["auditor"].get(url)
    assert listed.status_code == 200, listed.text
    assert [u["username"] for u in listed.json()] == [
        "the.auditor",
        "the.editor",
        "the.pa",
        "the.reviewer",
    ]
    assert (await team["outsider"].get(url)).status_code == 404

    owner = team["outsider"]
    personal = (await owner.get("/api/me/personal")).json()
    mine = (
        await owner.post("/api/ideas", json={"project_id": personal["id"], "title": "m"})
    ).json()
    got = await owner.get(f"/api/ideas/{mine['id']}/inventors")
    assert [u["username"] for u in got.json()] == ["the.outsider"]
    assert (await team["pa"].get(f"/api/ideas/{mine['id']}/inventors")).status_code == 404


async def test_claude_names_the_inventor(team):
    """TEST-TT-047-06 verifies REQ-TT-047-06: a username, "me" or "" on add_idea and
    update_idea, with the same rule; omitted leaves it unchanged."""
    slug = team["project"]["slug"]
    with acting_as(team["editor_user"]):
        named = payload(await call("add_idea", project=slug, title="a", inventor="the.reviewer"))
        assert named["inventor"] == "the.reviewer"
        nobody = payload(await call("add_idea", project=slug, title="b", inventor=""))
        assert nobody["inventor"] is None
        me = payload(await call("add_idea", project=slug, title="c", inventor="me"))
        assert me["inventor"] == "the.editor"
        for who in ("the.outsider", "no.such.person"):
            with pytest.raises(ToolError, match=REFUSED):
                await call("add_idea", project=slug, title="d", inventor=who)
            with pytest.raises(ToolError, match=REFUSED):
                await call("update_idea", idea_id=named["id"], inventor=who)

        got = payload(await call("update_idea", idea_id=named["id"], inventor="the.pa"))
        assert got["inventor"] == "the.pa"
        got = payload(await call("update_idea", idea_id=named["id"], title="renamed"))
        assert got["inventor"] == "the.pa"
        got = payload(await call("update_idea", idea_id=named["id"], inventor="me"))
        assert got["inventor"] == "the.editor"
        got = payload(await call("update_idea", idea_id=named["id"], inventor=""))
        assert got["inventor"] is None
        detail = payload(await call("get_idea", idea_id=me["id"]))
        assert detail["inventor"] == "the.editor"
