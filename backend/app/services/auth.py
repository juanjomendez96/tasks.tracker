"""Sign-in: password check with lockout, and sessions held in the database."""

import hmac
import re
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta

import pyotp
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import PendingLogin, RecoveryCode, TotpCredential, User, UserSession
from app.services import audit, clock, crypto, passwords, totp
from app.services.errors import Forbidden, Unauthenticated
from app.services.usernames import normalize_username

PENDING_FOR = timedelta(minutes=5)
RECOVERY_CODES = 10
MAX_FAILURES = 5
LOCK_FOR = timedelta(minutes=15)
SESSION_FOR = timedelta(hours=12)
REFUSED = "Invalid username or password, or the account is temporarily locked."


@dataclass(frozen=True)
class NewSession:
    token: str  # the cookie value; only its hash is stored
    csrf_token: str
    expires_at: datetime
    user: User


def is_locked(user: User, now: datetime) -> bool:
    return user.locked_until is not None and user.locked_until > now


async def lock_user(db: AsyncSession, user_id: int) -> User:
    """Load a user row for update, so the failure counter cannot be raced past."""
    user = await db.scalar(select(User).where(User.id == user_id).with_for_update())
    assert user is not None
    await db.refresh(user)
    return user


async def register_failure(db: AsyncSession, user: User, step: str = "password") -> bool:
    """Count one failed step on a locked-for-update row; True when this one locks the account."""
    user.failed_sign_ins += 1
    audit.security_event(db, "auth", "auth.failed", user.id, payload={"step": step})
    locks = user.failed_sign_ins >= MAX_FAILURES
    if locks:
        user.locked_until = clock.now() + LOCK_FOR
        user.failed_sign_ins = 0
        audit.security_event(db, "auth", "auth.locked", user.id)
    await db.commit()
    return locks


async def password_check(db: AsyncSession, username: str, password: str) -> User:
    """The password step. Every refusal looks the same: unknown, wrong, disabled or locked."""
    found = await db.scalar(select(User).where(User.username == normalize_username(username)))
    if found is None:
        await passwords.verify_dummy(password)
        audit.security_event(db, "auth", "auth.failed", 0, payload={"reason": "unknown_user"})
        await db.commit()
        raise Unauthenticated(REFUSED)
    user = await lock_user(db, found.id)
    now = clock.now()
    if is_locked(user, now) or user.disabled_at is not None:
        await db.commit()
        await passwords.verify_dummy(password)
        raise Unauthenticated(REFUSED)
    if not await passwords.verify(user.password_hash, password):
        await register_failure(db, user)
        raise Unauthenticated(REFUSED)
    await db.commit()  # release the row lock; nothing changed
    return user


async def create_session(db: AsyncSession, user: User) -> NewSession:
    """Complete a sign-in: reset the failure count and open a 12-hour session."""
    now = clock.now()
    token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    user = await lock_user(db, user.id)
    user.failed_sign_ins = 0
    user.locked_until = None
    audit.security_event(db, "auth", "auth.signed_in", user.id, actor=user.id)
    row = UserSession(
        user_id=user.id,
        token_hash=crypto.sha256(token),
        csrf_token=csrf,
        created_at=now,
        expires_at=now + SESSION_FOR,
    )
    db.add(row)
    await db.commit()
    return NewSession(token=token, csrf_token=csrf, expires_at=row.expires_at, user=user)


async def resolve_session(db: AsyncSession, token: str) -> tuple[UserSession, User] | None:
    """The live session and its enabled user for a cookie value; expired sessions are deleted."""
    row = await db.scalar(select(UserSession).where(UserSession.token_hash == crypto.sha256(token)))
    if row is None:
        return None
    if row.expires_at <= clock.now():
        await db.delete(row)
        await db.commit()
        return None
    user = await db.get(User, row.user_id)
    if user is None or user.disabled_at is not None:
        return None
    return row, user


def csrf_matches(session: UserSession, header: str | None) -> bool:
    return header is not None and hmac.compare_digest(session.csrf_token, header)


async def sign_out(db: AsyncSession, session_id: int, user_id: int) -> None:
    await db.execute(delete(UserSession).where(UserSession.id == session_id))
    audit.security_event(db, "auth", "auth.signed_out", user_id, actor=user_id)
    await db.commit()


# --- Pending sign-in: after the password, before the code ---------------------------------
@dataclass(frozen=True)
class Pending:
    state: str  # "totp_required" or "enrol_required"
    token: str


async def _credential(db: AsyncSession, user_id: int) -> TotpCredential | None:
    return await db.get(TotpCredential, user_id)


async def password_step(db: AsyncSession, username: str, password: str) -> Pending:
    user = await password_check(db, username, password)
    token = secrets.token_urlsafe(32)
    now = clock.now()
    # Housekeeping: nothing else removes lapsed pending sign-ins and sessions.
    await db.execute(delete(PendingLogin).where(PendingLogin.expires_at < now))
    await db.execute(delete(UserSession).where(UserSession.expires_at < now))
    db.add(
        PendingLogin(
            user_id=user.id,
            token_hash=crypto.sha256(token),
            created_at=now,
            expires_at=now + PENDING_FOR,
        )
    )
    credential = await _credential(db, user.id)
    await db.commit()
    confirmed = credential is not None and credential.confirmed_at is not None
    return Pending("totp_required" if confirmed else "enrol_required", token)


async def _pending(db: AsyncSession, token: str | None) -> tuple[PendingLogin, User]:
    """The live pending sign-in and its user, with the user row locked for the failure count."""
    row = (
        await db.scalar(select(PendingLogin).where(PendingLogin.token_hash == crypto.sha256(token)))
        if token
        else None
    )
    if row is None or row.used_at is not None or row.expires_at <= clock.now():
        raise Unauthenticated("The sign-in expired. Start again.")
    user = await lock_user(db, row.user_id)
    if user.disabled_at is not None or is_locked(user, clock.now()):
        await db.commit()
        raise Unauthenticated(REFUSED)
    return row, user


async def _fail(db: AsyncSession, user: User, step: str) -> None:
    await register_failure(db, user, step)
    raise Unauthenticated("That code is not valid.")


async def _finish(db: AsyncSession, pending: PendingLogin, user: User) -> NewSession:
    pending.used_at = clock.now()
    return await create_session(db, user)


# --- The code step -------------------------------------------------------------------------
def _normalise_recovery(code: str) -> str:
    return re.sub(r"[^0-9a-f]", "", code.lower())


async def new_recovery_codes(db: AsyncSession, user_id: int) -> list[str]:
    """Replace the user's recovery codes with ten new ones; returns them (only time they exist)."""
    await db.execute(delete(RecoveryCode).where(RecoveryCode.user_id == user_id))
    codes = []
    for _ in range(RECOVERY_CODES):
        raw = secrets.token_hex(10)  # 80 bits
        codes.append("-".join(raw[i : i + 5] for i in range(0, 20, 5)))
        db.add(RecoveryCode(user_id=user_id, code_hash=crypto.sha256(raw)))
    await db.flush()
    return codes


async def totp_step(
    db: AsyncSession, pending_token: str | None, code: str | None, recovery_code: str | None
) -> NewSession:
    pending, user = await _pending(db, pending_token)
    credential = await _credential(db, user.id)
    if credential is None or credential.confirmed_at is None:
        await db.commit()
        raise Unauthenticated("Set up your authenticator first.")
    if recovery_code:
        found = await db.scalar(
            select(RecoveryCode)
            .where(
                RecoveryCode.user_id == user.id,
                RecoveryCode.code_hash == crypto.sha256(_normalise_recovery(recovery_code)),
                RecoveryCode.used_at.is_(None),
            )
            .with_for_update()
        )
        if found is None:
            await _fail(db, user, "recovery_code")
        found.used_at = clock.now()
        audit.security_event(db, "auth", "auth.recovery_used", user.id, actor=user.id)
        return await _finish(db, pending, user)
    step = totp.verify(
        crypto.decrypt(credential.secret_encrypted),
        code or "",
        clock.now(),
        credential.last_used_step,
    )
    if step is None:
        await _fail(db, user, "code")
    credential.last_used_step = step
    return await _finish(db, pending, user)


# --- Enrolment -----------------------------------------------------------------------------
@dataclass(frozen=True)
class Enrolment:
    otpauth_uri: str
    qr_svg: str


async def start_enrolment(db: AsyncSession, pending_token: str | None) -> Enrolment:
    """Create (or replace) the unconfirmed secret and describe it as a URI and a QR code."""
    _, user = await _pending(db, pending_token)
    existing = await _credential(db, user.id)
    if existing is not None and existing.confirmed_at is not None:
        await db.commit()
        raise Forbidden("This account already has an authenticator.")
    secret = pyotp.random_base32()
    blob = crypto.encrypt(secret)
    if existing is None:
        db.add(TotpCredential(user_id=user.id, secret_encrypted=blob))
    else:
        existing.secret_encrypted = blob
    await db.commit()
    uri = totp.otpauth_uri(user.username, secret)
    return Enrolment(uri, totp.qr_svg(uri))


async def confirm_enrolment(
    db: AsyncSession, pending_token: str | None, code: str
) -> tuple[NewSession, list[str]]:
    pending, user = await _pending(db, pending_token)
    credential = await _credential(db, user.id)
    if credential is None or credential.confirmed_at is not None:
        await db.commit()
        raise Unauthenticated("Start the setup again.")
    step = totp.verify(crypto.decrypt(credential.secret_encrypted), code, clock.now(), None)
    if step is None:
        await _fail(db, user, "enrolment_code")
    credential.confirmed_at = clock.now()
    credential.last_used_step = step
    audit.security_event(db, "auth", "auth.enrolled", user.id, actor=user.id)
    codes = await new_recovery_codes(db, user.id)
    return await _finish(db, pending, user), codes
