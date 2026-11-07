"""Who is calling: a cookie session (the browser) or a personal token (Claude and scripts)."""

import hashlib
import hmac

from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_session
from app.services import auth as auth_svc
from app.services import tokens as tokens_svc
from app.services.principal import Principal


def stack_tag(secret_key: str) -> str:
    """8 hex characters that tell this stack's cookies apart (TT-048).

    Browsers keep cookies per host, never per port: every stack on localhost would otherwise share
    one `tt_session`, and signing in to one would end the session of all the others. Each stack has
    its own generated key; an HMAC over a fixed label, cut to 32 bits, gives nothing of it away.
    """
    return hmac.new(secret_key.encode(), b"tasks-tracker-cookie-name", hashlib.sha256).hexdigest()[
        :8
    ]


SESSION_COOKIE = f"tt_session_{stack_tag(settings.tracker_secret_key)}"
PENDING_COOKIE = f"tt_pending_{stack_tag(settings.tracker_secret_key)}"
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


async def current_principal(request: Request, db: AsyncSession = DB) -> Principal:
    """Every /api route but the sign-in steps depends on this: default deny.

    A personal token in the Authorization header, or else the session cookie. Never a query
    parameter. Writes by token need no CSRF header (a browser never sends one on its own).
    """
    header = request.headers.get("authorization")
    if header is None:
        return await session_principal(request, db)
    scheme, _, value = header.partition(" ")
    found = (
        await tokens_svc.resolve_token(db, value.strip()) if scheme.lower() == "bearer" else None
    )
    if found is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid or missing token")
    principal, user = found
    if user.must_change_password:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "change your password first")
    return principal


WHO = Depends(current_principal)
