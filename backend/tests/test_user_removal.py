"""TT-012: removing people from the application and from projects, and the data the screens need."""

from datetime import UTC, datetime

from sqlalchemy import select

from app.models import (
    ActivityLog,
    ApiToken,
    BoardMembership,
    PendingLogin,
    ProjectMembership,
    User,
    UserSession,
)


async def _project(client, name: str) -> dict:
    r = await client.post(
        "/api/projects", json={"name": name, "first_admin_username": client.username}
    )
    assert r.status_code == 201, r.text
    return r.json()


async def _join(client, project: dict, username: str, role: str = "editor") -> None:
    r = await client.post(
        f"/api/projects/{project['id']}/members", json={"username": username, "role": role}
    )
    assert r.status_code == 201, r.text


async def _disable(client, user_id: int):
    return await client.patch(f"/api/users/{user_id}", json={"disabled": True})


async def test_remove_takes_a_disabled_user_out_of_everything(client, make_user, as_user, db):
    """TEST-TT-012-01 verifies REQ-TT-012-01: memberships, board roles, sessions and tokens go."""
    alpha, beta = await _project(client, "Alpha"), await _project(client, "Beta")
    bob = await make_user("bob.example")
    bob_id = bob.id
    await _join(client, alpha, "bob.example")
    await _join(client, beta, "bob.example", "reviewer")
    bob_client = await as_user(bob)
    task = await bob_client.post(
        "/api/tasks", json={"project_id": alpha["id"], "title": "Written by Bob"}
    )
    assert task.status_code == 201, task.text
    board = (await client.get(f"/api/projects/{alpha['id']}/boards")).json()[0]
    assert (
        await client.put(f"/api/boards/{board['id']}/members/{bob.id}", json={"role": "reviewer"})
    ).status_code == 204
    db.add(
        ApiToken(
            user_id=bob.id,
            name="t",
            token_prefix="tt_bobbb",
            token_hash="b" * 64,
            created_at=datetime.now(UTC),
        )
    )
    await db.commit()

    assert (await _disable(client, bob.id)).status_code == 200
    # Simulate credentials that slipped in after the disable (e.g. a race): removal ends them too.
    from app.services import auth

    await auth.create_session(db, await db.get(User, bob_id))
    removed = await client.post(f"/api/users/{bob.id}/remove")
    assert removed.status_code == 200, removed.text
    body = removed.json()
    assert body["disabled"] is True and body["removed"] is True and body["projects"] == []

    db.expire_all()
    for model in (ProjectMembership, BoardMembership, UserSession, PendingLogin):
        assert await db.scalar(select(model).where(model.user_id == bob_id)) is None, model
    assert (await db.scalar(select(ApiToken).where(ApiToken.user_id == bob_id))).revoked_at
    assert (await bob_client.get("/api/projects")).status_code == 401
    # The history keeps the name.
    history = (await client.get(f"/api/tasks/{task.json()['id']}/activity")).json()
    assert any(row["actor_name"] == "bob.example" for row in history)


async def test_only_application_admins_remove(client, make_user, as_user):
    """TEST-TT-012-01 verifies REQ-TT-012-01: everyone else gets 403."""
    target = await make_user("target.example")
    await _disable(client, target.id)
    for role in ("user", "auditor"):
        other = await as_user(await make_user(f"the.{role}", role))
        assert (await other.post(f"/api/users/{target.id}/remove")).status_code == 403


async def test_sole_project_admin_cannot_be_removed(client, make_user, db):
    """TEST-TT-012-02 verifies REQ-TT-012-02, superseded by REQ-TT-026-03: the only admin of a
    project is removed like anyone else, and the project is left with no admin."""
    carol = await make_user("carol.example")
    carol_id = carol.id
    solo = await client.post(
        "/api/projects", json={"name": "Solo Project", "first_admin_username": "carol.example"}
    )
    assert solo.status_code == 201, solo.text
    await _disable(client, carol.id)

    r = await client.post(f"/api/users/{carol.id}/remove")
    assert r.status_code == 200, r.text
    db.expire_all()
    left = (
        await db.scalars(
            select(ProjectMembership.project_id).where(ProjectMembership.user_id == carol_id)
        )
    ).all()
    assert left == []
    access = {p["name"]: p["admins"] for p in (await client.get("/api/projects/access")).json()}
    assert access["Solo Project"] == 0


async def test_nobody_disables_or_removes_themselves(client, make_user):
    """TEST-TT-012-03 verifies REQ-TT-012-03: self-disable and self-remove are refused."""
    await make_user("other.admin", "admin")  # so the last-admin rule is not what refuses
    me = client.user
    disable = await _disable(client, me.id)
    assert disable.status_code == 422 and "your own" in disable.json()["detail"]
    remove = await client.post(f"/api/users/{me.id}/remove")
    assert remove.status_code == 422 and "your own" in remove.json()["detail"]


async def test_removal_is_one_security_event_with_ids(client, make_user, db):
    """TEST-TT-012-04 verifies REQ-TT-012-04: one `user.removed` row, ids only."""
    alpha = await _project(client, "Alpha")
    dave = await make_user("dave.example")
    await _join(client, alpha, "dave.example")
    await _disable(client, dave.id)
    assert (await client.post(f"/api/users/{dave.id}/remove")).status_code == 200
    rows = (await db.scalars(select(ActivityLog).where(ActivityLog.action == "user.removed"))).all()
    assert len(rows) == 1
    row = rows[0]
    assert row.entity_type == "user" and row.entity_id == dave.id
    assert row.actor_user_id == client.user.id
    assert row.payload == {"project_ids": [alpha["id"]]}
    events = (await client.get("/api/security-events")).json()
    assert any(e["action"] == "user.removed" for e in events)


async def test_enabling_a_removed_user_gives_no_project_back(client, make_user, as_user):
    """TEST-TT-012-05 verifies REQ-TT-012-05: enabled again, but a member of nothing."""
    alpha = await _project(client, "Alpha")
    erin = await make_user("erin.example")
    await _join(client, alpha, "erin.example")
    await _disable(client, erin.id)
    await client.post(f"/api/users/{erin.id}/remove")
    back = await client.patch(f"/api/users/{erin.id}", json={"disabled": False})
    assert back.status_code == 200
    assert back.json()["disabled"] is False and back.json()["removed"] is False
    assert back.json()["projects"] == []
    assert (await (await as_user(erin)).get("/api/projects")).json() == []


async def test_disable_then_enable_keeps_projects(client, make_user):
    """TEST-TT-012-05 verifies REQ-TT-012-05: a plain disable is fully reversible."""
    alpha = await _project(client, "Alpha")
    fay = await make_user("fay.example")
    await _join(client, alpha, "fay.example")
    await _disable(client, fay.id)
    back = (await client.patch(f"/api/users/{fay.id}", json={"disabled": False})).json()
    assert [p["project_id"] for p in back["projects"]] == [alpha["id"]]


async def test_an_enabled_account_must_be_disabled_first(client, make_user, db):
    """TEST-TT-012-15 verifies REQ-TT-012-15: 422, nothing changed."""
    alpha = await _project(client, "Alpha")
    gus = await make_user("gus.example")
    await _join(client, alpha, "gus.example")
    r = await client.post(f"/api/users/{gus.id}/remove")
    assert r.status_code == 422 and "disable" in r.json()["detail"].lower()
    assert await db.scalar(select(ProjectMembership).where(ProjectMembership.user_id == gus.id))


async def test_user_list_shows_projects_and_removed(client, make_user, as_user):
    """TEST-TT-012-06 verifies REQ-TT-012-06 as changed by REQ-TT-026-06: every project with
    its role, also ones the listing admin is not in, and `removed`."""
    alpha = await _project(client, "Alpha")
    await make_user("hal.example")
    await _join(client, alpha, "hal.example", "reviewer")
    # A project the listing admin is not in: made by another admin who keeps it to themselves.
    other_admin = await as_user(await make_user("other.admin", "admin"))
    hidden = (
        await other_admin.post(
            "/api/projects", json={"name": "Hidden", "first_admin_username": "other.admin"}
        )
    ).json()
    assert (
        await other_admin.post(
            f"/api/projects/{hidden['id']}/members",
            json={"username": "hal.example", "role": "editor"},
        )
    ).status_code == 201
    idle = await make_user("idle.example")
    await _disable(client, idle.id)  # disabled and a member of nothing: shown as removed

    rows = {u["username"]: u for u in (await client.get("/api/users")).json()}
    assert rows["hal.example"]["projects"] == [
        {"project_id": alpha["id"], "name": "Alpha", "role": "reviewer"},
        {"project_id": hidden["id"], "name": "Hidden", "role": "editor"},
    ]
    assert rows["hal.example"]["removed"] is False
    assert rows["idle.example"]["removed"] is True


async def test_member_candidates(client, make_user, as_user):
    """TEST-TT-012-07 verifies REQ-TT-012-07: active non-members only; 404 and 403 otherwise."""
    alpha = await _project(client, "Alpha")
    await make_user("ivy.example", display_name="Ivy")
    jon = await make_user("jon.example")
    await _join(client, alpha, "jon.example")
    gone = await make_user("gone.example")
    await _disable(client, gone.id)
    outsider = await as_user(await make_user("out.example"))

    r = await client.get(f"/api/projects/{alpha['id']}/member-candidates")
    assert r.status_code == 200
    names = {c["username"]: c for c in r.json()}
    assert "ivy.example" in names and names["ivy.example"]["display_name"] == "Ivy"
    assert "jon.example" not in names and "gone.example" not in names
    assert client.username not in names
    assert set(names["ivy.example"]) == {"id", "username", "display_name"}

    assert (await outsider.get(f"/api/projects/{alpha['id']}/member-candidates")).status_code == 404
    assert (
        await (await as_user(jon)).get(f"/api/projects/{alpha['id']}/member-candidates")
    ).status_code == 403
