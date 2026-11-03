"""Slice 6: the audit trail: who did what, security events, append-only, who may read (TT-007)."""

import json

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError

from app.mcp_server import current_principal
from app.models import ActivityLog
from app.services.principal import Principal
from tests.conftest import PASSWORD, totp_code
from tests.mcp_helpers import call
from tests.test_signin import enrol, fresh, password_step


async def rows(db, **where):
    stmt = select(ActivityLog).order_by(ActivityLog.id)
    for column, value in where.items():
        stmt = stmt.where(getattr(ActivityLog, column) == value)
    return list((await db.scalars(stmt)).all())


async def test_every_change_names_the_user_and_the_door(client, db):
    """TEST-TT-007-49 verifies REQ-TT-007-49: the user, and "claude" only through MCP."""
    project = (await client.post("/api/projects", json={"name": "Alpha"})).json()
    ui = (
        await client.post("/api/tasks", json={"project_id": project["id"], "title": "by hand"})
    ).json()
    token = current_principal.set(Principal(client.user.id, client.username, "admin", "claude"))
    try:
        via_claude = await call("create_task", project="alpha", title="by claude")
    finally:
        current_principal.reset(token)
    created = {r.entity_id: r for r in await rows(db, entity_type="task", action="created")}
    assert (created[ui["id"]].actor, created[ui["id"]].actor_user_id) == ("user", client.user.id)
    claude_row = next(r for i, r in created.items() if i != ui["id"])
    assert (claude_row.actor, claude_row.actor_user_id) == ("claude", client.user.id)
    assert via_claude


async def test_security_actions_are_recorded_without_secrets(
    client, make_user, as_user, give_totp, frozen_clock, db
):
    """TEST-TT-007-50 verifies REQ-TT-007-50: one row per action; no secret in any payload."""
    # Sign-in, failure, lockout, enrolment, recovery code, sign-out (through the real endpoints).
    await make_user("alice.example")
    async with fresh() as c:
        enrolled, secret = await enrol(c, frozen_clock)
        codes = enrolled.json()["recovery_codes"]
        await c.post("/api/auth/sign-out", headers={"X-CSRF-Token": enrolled.json()["csrf_token"]})
    async with fresh() as c:
        await password_step(c, "alice.example", "a wrong password!!")
    async with fresh() as c:
        await password_step(c)
        used = await c.post("/api/auth/totp", json={"recovery_code": codes[0]})
        csrf = used.json()["csrf_token"]
        changed = await c.post(
            "/api/auth/password",
            json={"current_password": PASSWORD, "new_password": "a new long passphrase"},
            headers={"X-CSRF-Token": csrf},
        )
        assert changed.status_code == 204
    bob = await make_user("bob.example")
    async with fresh() as c:
        for _ in range(5):
            await password_step(c, "bob.example", "wrong wrong wrong")
    # Account, role, token, membership and MFA changes.
    made = (
        await client.post("/api/users", json={"username": "carol.example", "password": PASSWORD})
    ).json()
    await client.patch(f"/api/users/{made['id']}", json={"app_role": "auditor"})
    await client.post(
        f"/api/users/{made['id']}/password-reset", json={"password": "another long passphrase"}
    )
    await give_totp(bob)
    await client.post(f"/api/users/{bob.id}/mfa-reset")
    await client.patch(f"/api/users/{made['id']}", json={"disabled": True})
    token = (await client.post("/api/tokens", json={"name": "t"})).json()
    await client.delete(f"/api/tokens/{token['id']}")
    project = (await client.post("/api/projects", json={"name": "Alpha"})).json()
    await client.post(
        f"/api/projects/{project['id']}/members", json={"username": "bob.example", "role": "editor"}
    )
    await client.patch(f"/api/projects/{project['id']}/members/{bob.id}", json={"role": "reviewer"})
    board = (await client.get(f"/api/projects/{project['id']}/boards")).json()[0]
    await client.put(f"/api/boards/{board['id']}/members/{bob.id}", json={"role": "auditor"})
    await client.delete(f"/api/projects/{project['id']}/members/{bob.id}")

    actions = {r.action for r in await rows(db)}
    expected = {
        "auth.signed_in", "auth.failed", "auth.locked", "auth.signed_out", "auth.enrolled",
        "auth.recovery_used", "auth.mfa_reset", "auth.password_changed", "token.created",
        "token.revoked", "user.created", "user.role_changed", "user.disabled",
        "user.password_reset", "membership.changed", "membership.removed",
    }  # fmt: skip
    assert expected <= actions, expected - actions
    everything = json.dumps([[r.entity_type, r.action, r.payload] for r in await rows(db)])
    for secret_value in (
        PASSWORD, "a wrong password!!", "wrong wrong wrong", "a new long passphrase",
        "another long passphrase", secret, token["token"], *codes,
        totp_code(secret, frozen_clock.value),
    ):  # fmt: skip
        assert secret_value not in everything


async def test_the_activity_log_cannot_be_changed_or_emptied(client, db):
    """TEST-TT-007-51 verifies REQ-TT-007-51: the database refuses UPDATE and DELETE."""
    project = (await client.post("/api/projects", json={"name": "Alpha"})).json()
    task = (
        await client.post("/api/tasks", json={"project_id": project["id"], "title": "x"})
    ).json()
    before = await db.scalar(select(func.count()).select_from(ActivityLog))
    for statement in ("UPDATE activity_log SET action = 'edited'", "DELETE FROM activity_log"):
        with pytest.raises(DBAPIError, match="append-only"):
            await db.execute(text(statement))
        await db.rollback()
    await client.delete(f"/api/tasks/{task['id']}")
    await client.delete(f"/api/projects/{project['id']}")
    assert await db.scalar(select(func.count()).select_from(ActivityLog)) > before  # only grows
    deleted = {r.action for r in await rows(db)}
    assert {"created", "deleted"} <= deleted


async def test_who_may_read_security_events_and_project_activity(client, make_user, as_user):
    """TEST-TT-007-52 verifies REQ-TT-007-52: security events for admins and auditors only."""
    auditor, plain = await make_user("the.auditor", "auditor"), await make_user("the.user")
    project = (
        await client.post(
            "/api/projects", json={"name": "Alpha", "first_admin_username": "the.user"}
        )
    ).json()
    assert (await (await as_user(plain)).get("/api/security-events")).status_code == 403
    assert (await (await as_user(auditor)).get("/api/security-events")).status_code == 200
    events = (await client.get("/api/security-events")).json()
    assert events and {"id", "action", "summary", "actor_name", "created_at"} <= set(events[0])
    assert any("signed in" in e["summary"] for e in events)
    # Project activity: members of any role, application auditors; nobody else.
    mine = await as_user(plain)
    feed = await mine.get(f"/api/projects/{project['id']}/activity")
    assert feed.status_code == 200 and feed.json()[0]["actor_name"] == "admin.test"
    assert (
        await (await as_user(auditor)).get(f"/api/projects/{project['id']}/activity")
    ).status_code == 200
    stranger = await as_user(await make_user("stranger"))
    assert (await stranger.get(f"/api/projects/{project['id']}/activity")).status_code == 404
    assert "security" not in json.dumps(feed.json())  # no sign-in rows in a project feed


async def test_old_history_has_no_author(client, db):
    """TEST-TT-007-53 verifies REQ-TT-007-53: rows from before accounts show no author."""
    project = (await client.post("/api/projects", json={"name": "Alpha"})).json()
    task = (
        await client.post("/api/tasks", json={"project_id": project["id"], "title": "x"})
    ).json()
    await db.execute(
        text(
            "INSERT INTO activity_log (entity_type, entity_id, action, actor, payload) "
            "VALUES ('task', :id, 'updated', 'user', '{\"changed\": [\"title\"]}')"
        ),
        {"id": task["id"]},
    )
    await db.commit()
    history = (await client.get(f"/api/tasks/{task['id']}/activity")).json()
    legacy = next(h for h in history if h["actor_name"] is None)
    assert legacy["summary"] == "Edited title"
    assert [h["actor_name"] for h in history if h["action"] == "created"] == ["admin.test"]
