"""Slice 2: the sign-in endpoints, TOTP enrolment, recovery codes and CSRF (TT-007)."""

import re

from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.auth import SESSION_COOKIE
from app.main import app
from app.models import PendingLogin, RecoveryCode, TotpCredential
from app.services import auth, crypto
from tests.conftest import PASSWORD, totp_code

SECRET = "JBSWY3DPEHPK3PXP"
RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # RFC 6238 test key "12345678901234567890"


def fresh() -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


async def password_step(c, username="alice.example", password=PASSWORD, **kwargs):
    return await c.post(
        "/api/auth/sign-in", json={"username": username, "password": password}, **kwargs
    )


async def test_password_step_gives_a_pending_sign_in_not_a_session(make_user, give_totp, db):
    """TEST-TT-007-06 verifies REQ-TT-007-06: a correct password alone opens no session."""
    user = await make_user()
    await give_totp(user)
    async with fresh() as c:
        r = await password_step(c)
        assert r.status_code == 200 and r.json() == {"state": "totp_required"}
        assert "tt_session" not in r.headers.get("set-cookie", "")
        assert "tt_pending" in r.headers["set-cookie"]
        assert (await c.get("/api/auth/me")).status_code == 401
    row = await db.scalar(select(PendingLogin))
    assert row.user_id == user.id and len(row.token_hash) == 64


async def test_failures_look_identical_over_http(make_user):
    """TEST-TT-007-07 verifies REQ-TT-007-07: same status and body for unknown and wrong."""
    await make_user()
    async with fresh() as c:
        unknown = await password_step(c, "nobody.here", "whatever whatever")
        wrong = await password_step(c, "alice.example", "whatever whatever")
    assert (unknown.status_code, unknown.json()) == (wrong.status_code, wrong.json())
    assert unknown.status_code == 401
    assert "whatever whatever" not in unknown.text + wrong.text  # REQ-TT-007-04: no password echoed


async def test_pending_sign_in_expires_and_is_single_use(make_user, give_totp, frozen_clock):
    """TEST-TT-007-15 verifies REQ-TT-007-15: five minutes, one completion."""
    user = await make_user()
    secret = await give_totp(user)
    async with fresh() as c:
        await password_step(c)
        code = totp_code(secret, frozen_clock.value)
        assert (await c.post("/api/auth/totp", json={"code": code})).status_code == 200
        again = await c.post(
            "/api/auth/totp", json={"code": totp_code(secret, frozen_clock.value, 1)}
        )
        assert again.status_code == 401  # the pending sign-in was spent
    async with fresh() as c:
        await password_step(c)
        frozen_clock.advance(minutes=5, seconds=1)
        late = await c.post("/api/auth/totp", json={"code": totp_code(secret, frozen_clock.value)})
        assert late.status_code == 401


async def test_lapsed_pending_sign_ins_are_swept(make_user, give_totp, frozen_clock, db):
    """TEST-TT-007-15 verifies REQ-TT-007-15: an expired pending sign-in does not pile up."""
    user = await make_user()
    await give_totp(user)
    async with fresh() as c:
        await password_step(c)
        frozen_clock.advance(minutes=6)
        await password_step(c)
    assert len((await db.scalars(select(PendingLogin))).all()) == 1


async def test_no_session_without_a_confirmed_totp(make_user):
    """TEST-TT-007-16 verifies REQ-TT-007-16: an unenrolled account only gets enrolment."""
    await make_user()
    async with fresh() as c:
        r = await password_step(c)
        assert r.json() == {"state": "enrol_required"}
        assert (await c.get("/api/projects")).status_code == 401
        assert (await c.get("/api/auth/me")).status_code == 401
        no_code = await c.post("/api/auth/totp", json={"code": "123456"})
        assert no_code.status_code == 401


async def test_enrolment_shows_a_server_made_qr_and_replaces_unconfirmed_secrets(
    make_user, db, frozen_clock
):
    """TEST-TT-007-17 verifies REQ-TT-007-17: otpauth URI plus an inline SVG made here."""
    user = await make_user()
    async with fresh() as c:
        await password_step(c)
        first = (await c.post("/api/auth/enrol/start")).json()
        assert first["otpauth_uri"].startswith("otpauth://totp/")
        assert "alice.example" in first["otpauth_uri"] and first["qr_svg"].startswith("<svg")
        assert "http://" not in first["qr_svg"].replace("http://www.w3.org/2000/svg", "")
        second = (await c.post("/api/auth/enrol/start")).json()
        assert second["otpauth_uri"] != first["otpauth_uri"]
    rows = (await db.scalars(select(TotpCredential))).all()
    assert len(rows) == 1 and rows[0].user_id == user.id and rows[0].confirmed_at is None


async def enrol(c, frozen_clock):
    """Run the whole first sign-in; returns (confirm response, secret)."""
    await password_step(c)
    uri = (await c.post("/api/auth/enrol/start")).json()["otpauth_uri"]
    secret = re.search(r"secret=([A-Z2-7]+)", uri).group(1)
    code = totp_code(secret, frozen_clock.value)
    return await c.post("/api/auth/enrol/confirm", json={"code": code}), secret


async def test_enrolment_confirms_with_a_code_and_opens_a_session(make_user, db, frozen_clock):
    """TEST-TT-007-21 verifies REQ-TT-007-21: ten recovery codes, shown once, stored hashed."""
    await make_user()
    async with fresh() as c:
        r, secret = await enrol(c, frozen_clock)
        assert r.status_code == 200
        codes = r.json()["recovery_codes"]
        assert len(codes) == 10 and len(set(codes)) == 10
        assert (await c.get("/api/auth/me")).json()["username"] == "alice.example"
    stored = (await db.scalars(select(RecoveryCode.code_hash))).all()
    assert len(stored) == 10 and not set(codes) & set(stored)
    credential = await db.scalar(select(TotpCredential))
    assert credential.confirmed_at is not None
    assert secret.encode() not in credential.secret_encrypted
    assert crypto.decrypt(credential.secret_encrypted) == secret


async def test_wrong_enrolment_code_is_refused_and_counts(make_user, db, frozen_clock):
    """TEST-TT-007-21 verifies REQ-TT-007-21: a wrong confirmation code opens nothing."""
    user = await make_user()
    async with fresh() as c:
        await password_step(c)
        await c.post("/api/auth/enrol/start")
        r = await c.post("/api/auth/enrol/confirm", json={"code": "000000"})
        assert r.status_code == 401
    await db.refresh(user)
    assert user.failed_sign_ins == 1


async def test_rfc_6238_vector_and_window(make_user, give_totp, frozen_clock):
    """TEST-TT-007-19 verifies REQ-TT-007-19: the RFC vector passes, two steps away does not."""
    from datetime import UTC, datetime

    from app.services import totp

    t59 = datetime.fromtimestamp(59, UTC)
    assert totp.verify(RFC_SECRET, "287082", t59, None) == 1
    assert totp.verify(RFC_SECRET, "287082", datetime.fromtimestamp(59 + 30, UTC), None) == 1
    assert totp.verify(RFC_SECRET, "287082", datetime.fromtimestamp(59 + 90, UTC), None) is None
    assert totp.verify(RFC_SECRET, "28708", t59, None) is None  # not six digits


async def test_a_code_cannot_be_used_twice(make_user, give_totp, frozen_clock, db):
    """TEST-TT-007-20 verifies REQ-TT-007-20: replay of a code, or of an earlier step, fails."""
    user = await make_user()
    secret = await give_totp(user)
    code = totp_code(secret, frozen_clock.value)
    earlier = totp_code(secret, frozen_clock.value, -1)
    async with fresh() as c:
        await password_step(c)
        assert (await c.post("/api/auth/totp", json={"code": code})).status_code == 200
    async with fresh() as c:
        await password_step(c)
        assert (await c.post("/api/auth/totp", json={"code": code})).status_code == 401
        assert (await c.post("/api/auth/totp", json={"code": earlier})).status_code == 401
        frozen_clock.advance(seconds=30)
        ok = await c.post("/api/auth/totp", json={"code": totp_code(secret, frozen_clock.value)})
        assert ok.status_code == 200


async def test_recovery_code_works_once_and_failures_count(make_user, frozen_clock, db, give_totp):
    """TEST-TT-007-22 verifies REQ-TT-007-22: a recovery code signs in once."""
    user = await make_user()
    await give_totp(user)
    codes = await auth.new_recovery_codes(db, user.id)
    await db.commit()
    async with fresh() as c:
        await password_step(c)
        assert (await c.post("/api/auth/totp", json={"recovery_code": codes[0]})).status_code == 200
    async with fresh() as c:
        await password_step(c)
        again = await c.post("/api/auth/totp", json={"recovery_code": codes[0]})
        assert again.status_code == 401
    await db.refresh(user)
    assert user.failed_sign_ins == 1


async def test_cookie_flags_follow_the_scheme(make_user, give_totp, frozen_clock):
    """TEST-TT-007-08 verifies REQ-TT-007-08: HttpOnly and Lax always, Secure only over HTTPS."""
    user = await make_user()
    secret = await give_totp(user)
    async with fresh() as c:
        r = await password_step(c)
        pending = r.headers["set-cookie"].lower()
        assert "httponly" in pending and "samesite=lax" in pending and "secure" not in pending
        done = await c.post("/api/auth/totp", json={"code": totp_code(secret, frozen_clock.value)})
        cookie = next(h for h in done.headers.get_list("set-cookie") if h.startswith("tt_session"))
        assert "HttpOnly" in cookie and "SameSite=lax" in cookie and "Path=/" in cookie
        assert "Secure" not in cookie
    async with fresh() as c:  # behind a proxy that terminates TLS
        proxied = await password_step(c, headers={"X-Forwarded-Proto": "https"})
        assert "secure" in proxied.headers["set-cookie"].lower()
    frozen_clock.advance(seconds=30)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="https://test") as c:
        await password_step(c)
        r = await c.post("/api/auth/totp", json={"code": totp_code(secret, frozen_clock.value)})
        cookie = next(h for h in r.headers.get_list("set-cookie") if h.startswith("tt_session"))
        assert "Secure" in cookie and "HttpOnly" in cookie


async def test_each_stack_names_its_own_cookies(make_user, give_totp, frozen_clock):
    """TEST-TT-048-01 verifies REQ-TT-048-01: cookies are per host, not per port, so the names
    come from the secret key; another stack's (or the old shared) `tt_session` is ignored."""
    from app import auth as web_auth
    from app.config import settings

    key = settings.tracker_secret_key
    tag = web_auth.stack_tag(key)
    assert re.fullmatch(r"[0-9a-f]{8}", tag)
    assert web_auth.stack_tag(key) == tag
    assert web_auth.stack_tag("b3RoZXItc3RhY2stb3RoZXIta2V5LTMyLWJ5dGVzISE=") != tag
    assert key not in tag and tag not in key
    assert web_auth.SESSION_COOKIE == f"tt_session_{tag}"
    assert web_auth.PENDING_COOKIE == f"tt_pending_{tag}"

    user = await make_user()
    secret = await give_totp(user)
    async with fresh() as c:
        r = await password_step(c)
        assert r.headers["set-cookie"].startswith(f"tt_pending_{tag}=")
        done = await c.post("/api/auth/totp", json={"code": totp_code(secret, frozen_clock.value)})
        cookie = next(h for h in done.headers.get_list("set-cookie") if h.startswith("tt_session"))
        assert cookie.startswith(f"tt_session_{tag}=")
        assert "HttpOnly" in cookie and "SameSite=lax" in cookie and "Path=/" in cookie
        token = c.cookies[f"tt_session_{tag}"]
        # Another stack on the same host signs in: its cookie sits next to ours, ours still works.
        c.cookies.set("tt_session", "from-another-stack")
        c.cookies.set("tt_session_0badc0de", "from-a-third-stack")
        assert (await c.get("/api/auth/me")).status_code == 200
    async with fresh() as c:  # the old shared name alone is no session here
        c.cookies.set("tt_session", token)
        assert (await c.get("/api/auth/me")).status_code == 401


async def test_plain_http_sign_in_is_allowed_from_any_address(make_user):
    """TEST-TT-007-54 verifies REQ-TT-007-54: no refusal for plain HTTP; cookie not Secure."""
    await make_user()
    transport = ASGITransport(app=app, client=("192.168.1.50", 5555))
    async with AsyncClient(transport=transport, base_url="http://my-mac.local") as c:
        r = await password_step(c)
        assert r.status_code == 200
        assert "secure" not in r.headers["set-cookie"].lower()


async def test_sign_out_clears_the_cookie_and_ends_the_session(make_user, give_totp, frozen_clock):
    """TEST-TT-007-10 verifies REQ-TT-007-10: the old cookie is refused after sign-out."""
    user = await make_user()
    secret = await give_totp(user)
    async with fresh() as c:
        await password_step(c)
        done = await c.post("/api/auth/totp", json={"code": totp_code(secret, frozen_clock.value)})
        csrf = done.json()["csrf_token"]
        old = c.cookies[SESSION_COOKIE]
        out = await c.post("/api/auth/sign-out", headers={"X-CSRF-Token": csrf})
        assert out.status_code == 204
        c.cookies.set(SESSION_COOKIE, old)
        assert (await c.get("/api/auth/me")).status_code == 401


async def signed_in(make_user, give_totp, frozen_clock):
    user = await make_user()
    secret = await give_totp(user)
    c = fresh()
    await password_step(c)
    done = await c.post("/api/auth/totp", json={"code": totp_code(secret, frozen_clock.value)})
    return c, done.json()["csrf_token"]


async def test_cookie_writes_need_the_csrf_header(make_user, give_totp, frozen_clock):
    """TEST-TT-007-46 verifies REQ-TT-007-46: no header, no write; the right header works."""
    c, csrf = await signed_in(make_user, give_totp, frozen_clock)
    try:
        assert (await c.get("/api/projects")).status_code == 200  # reads need no header
        body = {"name": "Alpha"}
        assert (await c.post("/api/sessions", json={"external_session_id": "x"})).status_code == 403
        wrong = await c.post(
            "/api/sessions", json={"external_session_id": "x"}, headers={"X-CSRF-Token": "nope"}
        )
        assert wrong.status_code == 403
        ok = await c.post(
            "/api/sessions", json={"external_session_id": "x"}, headers={"X-CSRF-Token": csrf}
        )
        assert ok.status_code == 201, (ok.text, body)
    finally:
        await c.aclose()


async def test_me_tells_when_the_session_ends(make_user, give_totp, frozen_clock):
    """TEST-TT-053-03 verifies REQ-TT-053-03: the stored expiry, 12 hours after signing in."""
    c, _ = await signed_in(make_user, give_totp, frozen_clock)
    try:
        expected = (frozen_clock.value + auth.SESSION_FOR).isoformat().replace("+00:00", "Z")
        frozen_clock.advance(hours=1)  # the expiry is fixed at sign-in, not moved by later calls
        me = (await c.get("/api/auth/me")).json()
        assert me["session_expires_at"] == expected
    finally:
        await c.aclose()
