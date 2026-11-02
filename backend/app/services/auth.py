"""Sign-in: password check with lockout, and sessions held in the database."""

import hmac
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User, UserSession
from app.services import clock, crypto, passwords
from app.services.errors import Unauthenticated
from app.services.users import normalize_username

MAX_FAILURES = 5
LOCK_FOR = timedelta(minutes=15)
SESSION_FOR = timedelta(hours=12)
REFUSED = "Invalid username or password, or the account is temporarily locked."


@dataclass(frozen=True)
class NewSession:
    token: str  # the cookie value; only its hash is stored
    csrf_token: str
    expires_at: datetime


def is_locked(user: User, now: datetime) -> bool:
    return user.locked_until is not None and user.locked_until > now


async def lock_user(db: AsyncSession, user_id: int) -> User:
    """Load a user row for update, so the failure counter cannot be raced past."""
    user = await db.scalar(select(User).where(User.id == user_id).with_for_update())
    assert user is not None
    await db.refresh(user)
    return user


async def register_failure(db: AsyncSession, user: User) -> bool:
    """Count one failed step on a locked-for-update row; True when this one locks the account."""
    user.failed_sign_ins += 1
    locks = user.failed_sign_ins >= MAX_FAILURES
    if locks:
        user.locked_until = clock.now() + LOCK_FOR
        user.failed_sign_ins = 0
    await db.commit()
    return locks


async def password_check(db: AsyncSession, username: str, password: str) -> User:
    """The password step. Every refusal looks the same: unknown, wrong, disabled or locked."""
    found = await db.scalar(select(User).where(User.username == normalize_username(username)))
    if found is None:
        await passwords.verify_dummy(password)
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
    row = UserSession(
        user_id=user.id,
        token_hash=crypto.sha256(token),
        csrf_token=csrf,
        created_at=now,
        expires_at=now + SESSION_FOR,
    )
    db.add(row)
    await db.commit()
    return NewSession(token=token, csrf_token=csrf, expires_at=row.expires_at)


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


async def sign_out(db: AsyncSession, session_id: int) -> None:
    await db.execute(delete(UserSession).where(UserSession.id == session_id))
    await db.commit()
