import secrets

from fastapi import Header, HTTPException, Query, status

from app.config import settings


def _valid(token: str | None) -> bool:
    return token is not None and secrets.compare_digest(token, settings.tracker_token)


async def require_token(
    authorization: str | None = Header(default=None),
    token: str | None = Query(default=None),  # EventSource cannot set headers
) -> None:
    bearer = authorization.removeprefix("Bearer ").strip() if authorization else None
    if not (_valid(bearer) or _valid(token)):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid or missing token")
