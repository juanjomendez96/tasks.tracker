"""Personal API tokens: how Claude and scripts act as a person. Shown once, kept only as a hash."""

import secrets
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ApiToken, User
from app.services import audit, clock, crypto
from app.services.errors import Forbidden, Invalid, NotFound
from app.services.principal import Principal


def _require_browser_session(principal: Principal) -> None:
    """Tokens are made and revoked from a signed-in session: a stolen token cannot mint more."""
    if principal.channel != "ui":
        raise Forbidden("tokens are managed from a signed-in browser session, not with a token")


async def create_token(
    db: AsyncSession, principal: Principal, name: str, expires_at: datetime | None
) -> tuple[ApiToken, str]:
    _require_browser_session(principal)
    if expires_at is not None and expires_at <= clock.now():
        raise Invalid("the expiry date must be in the future")
    value = "tt_" + secrets.token_urlsafe(32)
    row = ApiToken(
        user_id=principal.user_id,
        name=name.strip() or "token",
        token_prefix=value[:8],
        token_hash=crypto.sha256(value),
        created_at=clock.now(),
        expires_at=expires_at,
    )
    db.add(row)
    await db.flush()
    audit.security_event(
        db, "api_token", "token.created", row.id, actor=principal, payload={"name": row.name}
    )
    await db.commit()
    return row, value


async def list_tokens(db: AsyncSession, principal: Principal) -> list[ApiToken]:
    stmt = select(ApiToken).where(ApiToken.user_id == principal.user_id).order_by(ApiToken.id)
    return list((await db.scalars(stmt)).all())


async def revoke_token(db: AsyncSession, principal: Principal, token_id: int) -> None:
    _require_browser_session(principal)
    row = await db.scalar(
        select(ApiToken).where(ApiToken.id == token_id, ApiToken.user_id == principal.user_id)
    )
    if row is None:
        raise NotFound(f"token {token_id} not found")
    if row.revoked_at is None:
        row.revoked_at = clock.now()
        audit.security_event(db, "api_token", "token.revoked", row.id, actor=principal)
        await db.commit()


async def resolve_token(
    db: AsyncSession, value: str, channel: str = "api"
) -> tuple[Principal, User] | None:
    """The person a token stands for, or None when it is unknown, expired, revoked or disabled."""
    if not value:
        return None
    row = await db.scalar(select(ApiToken).where(ApiToken.token_hash == crypto.sha256(value)))
    now = clock.now()
    if row is None or row.revoked_at is not None or (row.expires_at and row.expires_at <= now):
        return None
    user = await db.get(User, row.user_id)
    if user is None or user.disabled_at is not None:
        return None
    row.last_used_at = now
    await db.commit()
    return Principal(user.id, user.username, user.app_role, channel), user
