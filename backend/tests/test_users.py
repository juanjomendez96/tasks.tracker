"""Slice 3: application roles and user administration (TT-007)."""

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.main import app
from app.models import ActivityLog, ApiToken, RecoveryCode, TotpCredential, User, UserSession
from tests.conftest import PASSWORD, totp_code

NEW_PASSWORD = "a brand new passphrase"


@pytest.fixture
async def people(make_user, as_user):
    """One signed-in client per application role."""
    out = {}
    for role in ("admin", "user", "auditor"):
        user = await make_user(f"the.{role}", role)
        out[role] = (user, await as_user(user))
    return out


async def test_new_users_default_to_the_user_role(people):
    """TEST-TT-007-26 verifies REQ-TT-007-26: no role given means `user`; unknown roles 422."""
    _, admin = people["admin"]
    made = await admin.post("/api/users", json={"username": "new.person", "password": PASSWORD})
    assert made.status_code == 201 and made.json()["app_role"] == "user"
    bad = await admin.post(
        "/api/users", json={"username": "x.person", "password": PASSWORD, "app_role": "root"}
    )
    assert bad.status_code == 422


async def test_only_admins_manage_accounts(people, make_user):
    """TEST-TT-007-27 verifies REQ-TT-007-27: five admin endpoints, 403 for everyone else."""
    target = await make_user("target.person")
    calls = [
        ("get", "/api/users", None),
        ("post", "/api/users", {"username": "someone.new", "password": PASSWORD}),
        ("patch", f"/api/users/{target.id}", {"app_role": "auditor"}),
        ("post", f"/api/users/{target.id}/password-reset", {"password": NEW_PASSWORD}),
        ("post", f"/api/users/{target.id}/mfa-reset", None),
    ]
    for role in ("user", "auditor"):
        _, client = people[role]
        for method, path, body in calls:
            r = await getattr(client, method)(path, **({"json": body} if body else {}))
            assert r.status_code == 403, (role, method, path)
    _, admin = people["admin"]
    for method, path, body in calls:
        r = await getattr(admin, method)(path, **({"json": body} if body else {}))
        assert r.status_code in (200, 201), (method, path, r.text)


async def test_last_admin_is_protected(people, db):
    """TEST-TT-007-29 verifies REQ-TT-007-29: the last enabled admin stays an enabled admin."""
    admin_user, admin = people["admin"]
    demote = await admin.patch(f"/api/users/{admin_user.id}", json={"app_role": "user"})
    disable = await admin.patch(f"/api/users/{admin_user.id}", json={"disabled": True})
    assert demote.status_code == 422 and disable.status_code == 422
    other = await admin.post(
        "/api/users", json={"username": "second.admin", "password": PASSWORD, "app_role": "admin"}
    )
    assert other.status_code == 201
    assert (
        await admin.patch(f"/api/users/{admin_user.id}", json={"app_role": "user"})
    ).status_code == 200


async def test_disabling_a_user_ends_every_credential(people, make_user, as_user, db):
    """TEST-TT-007-12 verifies REQ-TT-007-12: sessions and tokens go; sign-in is refused."""
    _, admin = people["admin"]
    victim = await make_user("victim.person")
    victim_client = await as_user(victim)
    from datetime import UTC, datetime

    db.add(
        ApiToken(
            user_id=victim.id,
            name="t",
            token_prefix="tt_abcde",
            token_hash="a" * 64,
            created_at=datetime.now(UTC),
        )
    )
    await db.commit()
    assert (await victim_client.get("/api/projects")).status_code == 200
    assert (
        await admin.patch(f"/api/users/{victim.id}", json={"disabled": True})
    ).status_code == 200
    assert (await victim_client.get("/api/projects")).status_code == 401
    assert (await db.scalar(select(ApiToken))).revoked_at is not None
    assert await db.scalar(select(UserSession).where(UserSession.user_id == victim.id)) is None
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as anon:
        r = await anon.post(
            "/api/auth/sign-in", json={"username": "victim.person", "password": PASSWORD}
        )
        assert r.status_code == 401 and "Invalid username or password" in r.json()["detail"]


async def test_admin_set_password_must_be_changed(people, make_user, as_user, db):
    """TEST-TT-007-14 verifies REQ-TT-007-14: until it is changed, only change and sign-out work."""
    _, admin = people["admin"]
    made = (
        await admin.post("/api/users", json={"username": "fresh.person", "password": PASSWORD})
    ).json()
    assert made["must_change_password"] is True
    user = await db.get(User, made["id"])
    client = await as_user(user)
    assert (await client.get("/api/projects")).status_code == 403
    assert (await client.get("/api/auth/me")).json()["must_change_password"] is True
    short = await client.post(
        "/api/auth/password", json={"current_password": PASSWORD, "new_password": "short"}
    )
    assert short.status_code == 422  # TEST-TT-007-05: the change enforces the minimum too
    wrong = await client.post(
        "/api/auth/password",
        json={"current_password": "not it not it", "new_password": NEW_PASSWORD},
    )
    assert wrong.status_code == 401
    ok = await client.post(
        "/api/auth/password", json={"current_password": PASSWORD, "new_password": NEW_PASSWORD}
    )
    assert ok.status_code == 204
    assert (await client.get("/api/projects")).status_code == 200
    from app.services import auth

    await db.refresh(user)
    assert user.must_change_password is False
    from app.services.errors import Unauthenticated

    with pytest.raises(Unauthenticated):
        await auth.password_check(db, "fresh.person", PASSWORD)
    assert (await auth.password_check(db, "fresh.person", NEW_PASSWORD)).id == user.id


async def test_password_reset_forces_a_change_and_ends_sessions(people, make_user, as_user, db):
    """TEST-TT-007-14 verifies REQ-TT-007-14: an admin reset also ends the user's sessions."""
    _, admin = people["admin"]
    victim = await make_user("forgetful.person")
    victim_client = await as_user(victim)
    r = await admin.post(f"/api/users/{victim.id}/password-reset", json={"password": NEW_PASSWORD})
    assert r.status_code == 200 and r.json()["must_change_password"] is True
    assert (await victim_client.get("/api/auth/me")).status_code == 401
    short = await admin.post(f"/api/users/{victim.id}/password-reset", json={"password": "short"})
    assert short.status_code == 422


async def test_mfa_reset_starts_enrolment_again(
    people, make_user, as_user, give_totp, db, frozen_clock
):
    """TEST-TT-007-23 verifies REQ-TT-007-23: credential, codes and sessions go; event kept."""
    from app.services import auth

    admin_user, admin = people["admin"]
    victim = await make_user("locked.out")
    await give_totp(victim)
    await auth.new_recovery_codes(db, victim.id)
    await db.commit()
    victim_client = await as_user(victim)
    assert (await admin.post(f"/api/users/{victim.id}/mfa-reset")).status_code == 200
    assert (await victim_client.get("/api/auth/me")).status_code == 401
    assert await db.scalar(select(TotpCredential)) is None
    assert await db.scalar(select(RecoveryCode)) is None
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as anon:
        r = await anon.post(
            "/api/auth/sign-in", json={"username": "locked.out", "password": PASSWORD}
        )
        assert r.json() == {"state": "enrol_required"}
    event = await db.scalar(select(ActivityLog).where(ActivityLog.action == "auth.mfa_reset"))
    assert event.entity_id == victim.id and event.actor_user_id == admin_user.id
    assert totp_code("JBSWY3DPEHPK3PXP", frozen_clock.value)  # (the helper still works)


async def test_user_list_shows_status_without_secrets(people, make_user, give_totp):
    _, admin = people["admin"]
    enrolled = await make_user("enrolled.person")
    await give_totp(enrolled)
    rows = {u["username"]: u for u in (await admin.get("/api/users")).json()}
    assert rows["enrolled.person"]["mfa_enrolled"] is True
    assert rows["the.user"]["mfa_enrolled"] is False
    assert "password_hash" not in rows["the.user"] and "password" not in rows["the.user"]
    assert not [k for k in rows["the.user"] if "mail" in k]
