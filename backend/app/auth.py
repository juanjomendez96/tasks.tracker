"""Who is calling: cookie sessions (the browser), and for now the legacy shared token."""

import secrets

from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_session
from app.services import auth as auth_svc
from app.services.principal import Principal

SESSION_COOKIE = "tt_session"
PENDING_COOKIE = "tt_pending"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
# An admin-set password must be changed before anything else is allowed.
ALLOWED_WHEN_PASSWORD_MUST_CHANGE = {"/api/auth/password", "/api/auth/sign-out", "/api/auth/me"}


def is_https(request: Request) -> bool:
    """Directly, or behind a proxy that says so. Decides the cookie's Secure flag."""
    forwarded = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    return request.url.scheme == "https" or forwarded == "https"


def set_cookie(
    response: Response, request: Request, name: str, value: str, max_age: int, path: str
) -> None:
    response.set_cookie(
        name,
        value,
        max_age=max_age,
        path=path,
        httponly=True,
        samesite="lax",
        secure=is_https(request),
    )


DB = Depends(get_session)


async def session_principal(request: Request, db: AsyncSession = DB) -> Principal:
    """The signed-in user for a session cookie; writes need the matching X-CSRF-Token."""
    token = request.cookies.get(SESSION_COOKIE)
    found = await auth_svc.resolve_session(db, token) if token else None
    if found is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "not signed in")
    session, user = found
    if user.must_change_password and request.url.path not in ALLOWED_WHEN_PASSWORD_MUST_CHANGE:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "change your password first")
    if request.method not in SAFE_METHODS and not auth_svc.csrf_matches(
        session, request.headers.get("x-csrf-token")
    ):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "missing or invalid CSRF token")
    return Principal(user.id, user.username, user.app_role, "ui", session.id)


def _shared_token_valid(token: str | None) -> bool:
    return token is not None and secrets.compare_digest(token, settings.tracker_token)


async def authenticate(request: Request, db: AsyncSession = DB) -> Principal | None:
    """Every /api route but sign-in. Transitional: the shared token still works (until slice 5)."""
    header = request.headers.get("authorization", "")
    if _shared_token_valid(header.removeprefix("Bearer ").strip() or None):
        return None
    return await session_principal(request, db)
