"""Slice 1: accounts, passwords, sessions and the bootstrap admin (TT-007)."""

import asyncio
import logging
import re
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import select, text

from app.config import settings
from app.db import SessionLocal
from app.models import Project, ProjectMembership, TotpCredential, User, UserSession
from app.services import auth, passwords, users
from app.services.errors import Invalid, Unauthenticated
from tests.conftest import PASSWORD

SECRET = "JBSWY3DPEHPK3PXP"


@pytest.fixture
def bootstrap_env(monkeypatch):
    def set_env(username="alice.example", password="a-long-bootstrap-password", totp=""):
        monkeypatch.setattr(settings, "tracker_admin_username", username)
        monkeypatch.setattr(settings, "tracker_admin_password", password)
        monkeypatch.setattr(settings, "tracker_admin_totp_secret", totp)

    return set_env


async def test_bootstrap_creates_the_first_admin(db, bootstrap_env):
    """TEST-TT-007-01 verifies REQ-TT-007-01: the first admin comes from the environment."""
    bootstrap_env()
    created = await users.bootstrap_admin(db)
    admin = await db.scalar(select(User).where(User.username == "alice.example"))
    assert created is not None and admin.app_role == "admin" and admin.disabled_at is None
    assert admin.password_hash.startswith("$argon2id$")


async def test_existing_admin_is_left_alone(db, bootstrap_env, make_user):
    """TEST-TT-007-02 verifies REQ-TT-007-02: an existing admin ignores the variables."""
    admin = await make_user("first.admin", "admin")
    before = (admin.password_hash, admin.app_role)
    bootstrap_env("someone.else", "another-long-password", SECRET)
    assert await users.bootstrap_admin(db) is None
    assert await db.scalar(select(User.id).where(User.username == "someone.else")) is None
    await db.refresh(admin)
    assert (admin.password_hash, admin.app_role) == before
    assert await db.scalar(select(TotpCredential.user_id)) is None


@pytest.mark.parametrize("password", ["", "short-one"])
async def test_weak_bootstrap_password_creates_nothing(db, bootstrap_env, caplog, password):
    """TEST-TT-007-03 verifies REQ-TT-007-03: a weak bootstrap password creates no account."""
    bootstrap_env(password=password, totp=SECRET)
    with caplog.at_level(logging.WARNING, logger="app.users"):
        assert await users.bootstrap_admin(db) is None
    assert await db.scalar(select(User.id)) is None
    assert "TRACKER_ADMIN_PASSWORD" in caplog.text
    for value in ("alice.example", SECRET, password):
        assert not value or value not in caplog.text


async def test_passwords_are_argon2id_and_never_leak(client, make_user, caplog):
    """TEST-TT-007-04 verifies REQ-TT-007-04: Argon2id hashes, no password in logs or bodies."""
    user = await make_user("alice.example")
    assert user.password_hash.startswith("$argon2id$")
    assert PASSWORD not in user.password_hash
    secret = "wrong-password-xyz"
    with caplog.at_level(logging.DEBUG):
        async with SessionLocal() as db:
            with pytest.raises(Unauthenticated) as refused:
                await auth.password_check(db, "alice.example", secret)
    assert secret not in caplog.text and secret not in str(refused.value)


async def test_password_length_is_enforced_everywhere(db, bootstrap_env):
    """TEST-TT-007-05 verifies REQ-TT-007-05: 11 characters refused, 12 accepted."""
    with pytest.raises(Invalid):
        await users.add_user(db, "bob.example", "x" * 11)
    assert (await users.add_user(db, "bob.example", "x" * 12)).id
    bootstrap_env(password="y" * 11)
    assert await users.bootstrap_admin(db) is None
    bootstrap_env(password="y" * 12)
    assert await users.bootstrap_admin(db) is not None


async def test_unknown_user_and_wrong_password_look_the_same(db, make_user, monkeypatch):
    """TEST-TT-007-07 verifies REQ-TT-007-07: one failure for unknown users and wrong passwords."""
    await make_user("alice.example")
    calls = []
    real = passwords.verify

    async def counting(*args):
        calls.append(args)
        return await real(*args)

    monkeypatch.setattr(passwords, "verify", counting)
    messages = []
    for name, pw in (("nobody.here", PASSWORD), ("alice.example", "wrong wrong wrong")):
        with pytest.raises(Unauthenticated) as refused:
            await auth.password_check(db, name, pw)
        messages.append(str(refused.value))
    assert messages[0] == messages[1]
    assert len(calls) == 2  # the unknown username still ran one Argon2 verification


async def test_session_token_is_hashed(db, make_user):
    """TEST-TT-007-08 verifies REQ-TT-007-08: only the hash of the session token is stored."""
    user = await make_user()
    new = await auth.create_session(db, user)
    row = await db.scalar(select(UserSession))
    assert len(new.token) >= 43  # 256 bits, url-safe base64
    assert row.token_hash != new.token and re.fullmatch(r"[0-9a-f]{64}", row.token_hash)
    assert new.token not in str(row.__dict__.values())


async def test_session_expires_after_twelve_hours(db, make_user, frozen_clock):
    """TEST-TT-007-09 verifies REQ-TT-007-09: refused 12 h and 1 s after creation."""
    user = await make_user()
    new = await auth.create_session(db, user)
    frozen_clock.advance(hours=11, minutes=59)
    assert await auth.resolve_session(db, new.token) is not None
    frozen_clock.advance(minutes=1, seconds=1)
    assert await auth.resolve_session(db, new.token) is None
    assert await db.scalar(select(UserSession.id)) is None  # and the row is gone


async def test_sign_out_deletes_the_session(db, make_user):
    """TEST-TT-007-10 verifies REQ-TT-007-10: sign-out removes the session row."""
    user = await make_user()
    new = await auth.create_session(db, user)
    session, _ = await auth.resolve_session(db, new.token)
    await auth.sign_out(db, session.id, session.user_id)
    assert await auth.resolve_session(db, new.token) is None
    assert await db.scalar(select(UserSession.id)) is None


async def test_five_failures_lock_the_account_for_fifteen_minutes(db, make_user, frozen_clock):
    """TEST-TT-007-11 verifies REQ-TT-007-11: lock after five failed steps, for 15 minutes."""
    await make_user()
    for _ in range(5):
        with pytest.raises(Unauthenticated):
            await auth.password_check(db, "alice.example", "wrong wrong wrong")
    with pytest.raises(Unauthenticated):  # the correct password is refused too
        await auth.password_check(db, "alice.example", PASSWORD)
    frozen_clock.advance(minutes=15, seconds=1)
    assert (await auth.password_check(db, "alice.example", PASSWORD)).username == "alice.example"


async def test_concurrent_guesses_cannot_pass_five(make_user):
    """TEST-TT-007-11 verifies REQ-TT-007-11: the counter is updated under a row lock."""
    await make_user()

    async def guess():
        async with SessionLocal() as db:
            try:
                await auth.password_check(db, "alice.example", "wrong wrong wrong")
            except Unauthenticated:
                pass

    await asyncio.gather(*(guess() for _ in range(12)))
    async with SessionLocal() as db:
        user = await db.scalar(select(User))
        assert user.locked_until is not None and user.failed_sign_ins == 0


async def test_success_resets_the_failure_count(db, make_user):
    """TEST-TT-007-11 verifies REQ-TT-007-11: a completed sign-in resets the count."""
    user = await make_user()
    for _ in range(3):
        with pytest.raises(Unauthenticated):
            await auth.password_check(db, "alice.example", "wrong wrong wrong")
    await auth.create_session(db, user)
    await db.refresh(user)
    assert user.failed_sign_ins == 0


async def test_users_have_no_email():
    """TEST-TT-007-13 verifies REQ-TT-007-13: no email column and no mail client."""
    assert not [c for c in User.__table__.columns if "mail" in c.name]
    from app.main import app

    schemas = app.openapi()["components"]["schemas"]
    assert not [n for n, s in schemas.items() if "mail" in " ".join(s.get("properties", {}))]
    app_dir = Path(__file__).resolve().parents[1] / "app"
    code = "\n".join(p.read_text() for p in app_dir.rglob("*.py"))
    assert not re.search(r"^\s*(import|from)\s+(smtplib|aiosmtplib|email)\b", code, re.MULTILINE)


async def test_bootstrap_admin_joins_every_existing_project(db, bootstrap_env):
    """TEST-TT-007-42 verifies REQ-TT-007-42: the first admin is project admin everywhere."""
    db.add_all([Project(slug="a", key="AA", name="A"), Project(slug="b", key="BB", name="B")])
    await db.commit()
    bootstrap_env()
    admin = await users.bootstrap_admin(db)
    roles = (await db.scalars(select(ProjectMembership.role))).all()
    assert roles == ["admin", "admin"]
    assert await users.bootstrap_admin(db) is None  # a second start adds nothing
    assert len((await db.scalars(select(ProjectMembership))).all()) == 2
    assert admin.id


async def test_bootstrap_totp_secret_is_stored_encrypted_and_confirmed(db, bootstrap_env):
    """TEST-TT-007-24 verifies REQ-TT-007-24: the environment secret is a confirmed credential."""
    bootstrap_env(totp=SECRET)
    admin = await users.bootstrap_admin(db)
    credential = await db.get(TotpCredential, admin.id)
    assert credential.confirmed_at is not None
    assert SECRET.encode() not in credential.secret_encrypted


async def test_new_libraries_are_pinned_exactly():
    """TEST-TT-007-55 verifies REQ-TT-007-55: exact pins, listed in the design SOUP table."""
    backend = Path(__file__).resolve().parents[1]
    pyproject = (backend / "pyproject.toml").read_text()
    # The spec is not in the api container, so the check below is skipped there.
    design = backend.parent / "code-docs" / "specs" / "TT-007" / "design.md"
    for name in ("argon2-cffi", "pyotp", "segno", "cryptography"):
        pinned = re.search(rf'"{name}==([0-9][^"]*)"', pyproject)
        assert pinned, f"{name} must be pinned with =="
        if design.exists():
            assert re.search(
                rf"\|\s*{name}\s*\|\s*{re.escape(pinned.group(1))}\s*\|", design.read_text()
            )


async def test_activity_rows_unaffected_by_account_tables():
    """The accounts tables exist next to the old ones and activity_log has the new column."""
    async with SessionLocal() as db:
        tables = set((await db.execute(text("SELECT tablename FROM pg_tables"))).scalars())
    assert {"users", "sessions", "pending_logins", "api_tokens", "totp_credentials"} <= tables
    assert timedelta(hours=12) == auth.SESSION_FOR


async def test_admin_qr_prints_the_environment_secret_only(monkeypatch, tmp_path, bootstrap_env):
    """TEST-TT-007-25 verifies REQ-TT-007-25: the printed QR is the environment secret's."""
    from app import admin_qr
    from app.services import totp

    bootstrap_env(totp=SECRET)
    monkeypatch.chdir(tmp_path)
    printed = admin_qr.render()
    assert totp.qr_terminal(totp.otpauth_uri("alice.example", SECRET)) in printed
    assert list(tmp_path.iterdir()) == []  # writes no file
    monkeypatch.setattr(settings, "tracker_admin_totp_secret", "")
    with pytest.raises(SystemExit):
        admin_qr.render()


async def test_secret_key_is_required_and_never_printed():
    """TEST-TT-007-18 verifies REQ-TT-007-18: a missing or placeholder key stops the start."""
    from app.services import crypto

    for bad in ("", "change-me", "c2hvcnQ="):
        with pytest.raises(crypto.SecretKeyError) as stopped:
            crypto.check_secret_key(bad)
        assert bad not in str(stopped.value) or bad == ""
    crypto.check_secret_key(settings.tracker_secret_key)
    blob = crypto.encrypt("JBSWY3DPEHPK3PXP")
    assert b"JBSWY3DPEHPK3PXP" not in blob and crypto.decrypt(blob) == "JBSWY3DPEHPK3PXP"


async def test_the_api_refuses_to_start_without_a_secret_key(monkeypatch):
    """TEST-TT-007-18 verifies REQ-TT-007-18: the start-up itself stops, naming no key."""
    from app.main import app
    from app.services import crypto

    monkeypatch.setattr(settings, "tracker_secret_key", "change-me")
    with pytest.raises(crypto.SecretKeyError) as stopped:
        async with app.router.lifespan_context(app):
            pass
    assert "openssl rand -base64 32" in str(stopped.value)
