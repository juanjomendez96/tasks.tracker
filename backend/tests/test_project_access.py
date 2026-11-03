"""TT-026: application admins manage access to every project; a project may have no admin."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

from sqlalchemy import select

from app.models import ProjectMembership
from tests.mcp_helpers import call, payload
from tests.test_permissions import team  # noqa: F401  (fixture)


async def _members(client, pid):
    r = await client.get(f"/api/projects/{pid}/members")
    assert r.status_code == 200, r.text
    return {m["username"]: m["role"] for m in r.json()}


async def test_application_admins_manage_access_to_any_project(team, client, db):
    """TEST-TT-026-01 verifies REQ-TT-026-01: the application admin is no member of Alpha, yet
    lists, adds, changes and removes its members; everyone else keeps today's answers."""
    pid = team["project"]["id"]
    assert await _members(client, pid) == {
        "the.pa": "admin",
        "the.editor": "editor",
        "the.reviewer": "reviewer",
        "the.auditor": "auditor",
    }
    candidates = await client.get(f"/api/projects/{pid}/member-candidates")
    assert candidates.status_code == 200
    assert "the.outsider" in [c["username"] for c in candidates.json()]
    added = await client.post(
        f"/api/projects/{pid}/members", json={"username": "the.outsider", "role": "reviewer"}
    )
    assert added.status_code == 201, added.text
    outsider = team["outsider_user"].id
    changed = await client.patch(f"/api/projects/{pid}/members/{outsider}", json={"role": "editor"})
    assert changed.status_code == 204, changed.text
    assert (await _members(client, pid))["the.outsider"] == "editor"
    removed = await client.delete(f"/api/projects/{pid}/members/{outsider}")
    assert removed.status_code == 204
    assert "the.outsider" not in await _members(client, pid)

    # Others: 404 when not a member, 403 below project admin (unchanged).
    assert (await team["outsider"].get(f"/api/projects/{pid}/members")).status_code == 404
    refused = await team["editor"].post(
        f"/api/projects/{pid}/members", json={"username": "the.outsider", "role": "reviewer"}
    )
    assert refused.status_code == 403
    assert (await team["app_auditor"].delete(f"/api/projects/{pid}/members/1")).status_code in (
        403,
        404,
    )


async def test_access_rights_do_not_open_the_project(team, client):
    """TEST-TT-026-02 verifies REQ-TT-026-02: without a role the application admin still gets 404
    for the project and its content, and gets exactly the role they give themselves."""
    pid = team["project"]["id"]
    for path in (
        f"/api/projects/{pid}",
        f"/api/projects/{pid}/boards",
        f"/api/projects/{pid}/analytics",
        f"/api/projects/{pid}/boards/board",
    ):
        assert (await client.get(path)).status_code == 404, path
    assert (await client.get("/api/projects")).json() == []
    me = client.username
    mine = await client.post(
        f"/api/projects/{pid}/members", json={"username": me, "role": "reviewer"}
    )
    assert mine.status_code == 201, mine.text
    assert (await client.get(f"/api/projects/{pid}")).json()["my_role"] == "reviewer"
    task = await client.post("/api/tasks", json={"project_id": pid, "title": "nope"})
    assert task.status_code == 403  # a reviewer does not write


async def test_the_last_project_admin_can_be_demoted_or_removed(team, client, make_user, db):
    """TEST-TT-026-03 verifies REQ-TT-026-03: no one-admin rule, here or on user removal."""
    pid = team["project"]["id"]
    pa = team["pa_user"].id
    demoted = await client.patch(f"/api/projects/{pid}/members/{pa}", json={"role": "editor"})
    assert demoted.status_code == 204, demoted.text
    assert "admin" not in (await _members(client, pid)).values()
    promoted = await client.patch(f"/api/projects/{pid}/members/{pa}", json={"role": "admin"})
    assert promoted.status_code == 204
    gone = await client.delete(f"/api/projects/{pid}/members/{pa}")
    assert gone.status_code == 204, gone.text
    assert "the.pa" not in await _members(client, pid)

    # Removing a disabled user who is a project's only admin.
    carol = await make_user("carol.example")
    carol_id = carol.id
    solo = await client.post(
        "/api/projects", json={"name": "Solo", "first_admin_username": "carol.example"}
    )
    assert solo.status_code == 201
    assert (
        await client.patch(f"/api/users/{carol_id}", json={"disabled": True})
    ).status_code == 200
    removed = await client.post(f"/api/users/{carol_id}/remove")
    assert removed.status_code == 200, removed.text
    db.expire_all()
    left = await db.scalars(select(ProjectMembership).where(ProjectMembership.user_id == carol_id))
    assert left.all() == []


async def test_a_project_admin_may_leave_the_project(team):
    """TEST-TT-026-04 verifies REQ-TT-026-04: removing your own membership works (the
    application-level self rules are tested in test_user_removal, unchanged)."""
    pid = team["project"]["id"]
    pa = team["pa_user"].id
    r = await team["pa"].delete(f"/api/projects/{pid}/members/{pa}")
    assert r.status_code == 204, r.text
    assert (await team["pa"].get(f"/api/projects/{pid}")).status_code == 404


async def test_a_project_is_created_without_an_admin(team, client, claude_acts_as_the_admin):
    """TEST-TT-026-05 verifies REQ-TT-026-05: REST and MCP, no first admin means no members;
    a named one is still checked and made admin."""
    # The test client names itself first admin unless told otherwise (conftest): None is "omitted".
    for body in (
        {"name": "Bare", "first_admin_username": None},
        {"name": "Blank", "first_admin_username": ""},
    ):
        r = await client.post("/api/projects", json=body)
        assert r.status_code == 201, r.text
        assert await _members(client, r.json()["id"]) == {}
    ghost = await client.post("/api/projects", json={"name": "Ghost", "first_admin_username": "x"})
    assert ghost.status_code == 422
    named = await client.post(
        "/api/projects", json={"name": "Named", "first_admin_username": "the.pa"}
    )
    assert await _members(client, named.json()["id"]) == {"the.pa": "admin"}
    via_mcp = payload(await call("create_project", name="Via Claude"))
    assert await _members(client, via_mcp["id"]) == {}


async def test_every_project_for_access_management(team, client):
    """TEST-TT-026-06 verifies REQ-TT-026-06 on the server: GET /projects/access lists every
    project with its number of admins, for application admins only; the users list shows every
    project a person is in."""
    pid = team["project"]["id"]
    bare = (
        await client.post("/api/projects", json={"name": "Bare", "first_admin_username": None})
    ).json()
    r = await client.get("/api/projects/access")
    assert r.status_code == 200, r.text
    rows = {p["id"]: p for p in r.json()}
    assert rows[pid]["name"] == "Alpha" and rows[pid]["admins"] == 1
    assert rows[bare["id"]]["admins"] == 0
    assert [p["name"] for p in r.json()] == sorted(p["name"] for p in r.json())
    for who in ("pa", "editor", "outsider", "app_auditor"):
        assert (await team[who].get("/api/projects/access")).status_code == 403, who
    users = {u["username"]: u for u in (await client.get("/api/users")).json()}
    assert [p["project_id"] for p in users["the.editor"]["projects"]] == [pid]
