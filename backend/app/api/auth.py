"""Sign-in, enrolment and sign-out. Thin: the steps live in services/auth.py."""

from datetime import datetime

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import PENDING_COOKIE, SESSION_COOKIE, session_principal, set_cookie
from app.db import get_session
from app.services import auth as svc
from app.services import users as users_svc
from app.services.errors import Unauthenticated
from app.services.principal import Principal


def no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


# Public: these are how a person signs in. /me and /sign-out check the session themselves.
public_router = APIRouter(prefix="/auth", tags=["auth"], dependencies=[Depends(no_store)])
DB = Depends(get_session)
SESSION = Depends(session_principal)


def _me(user, csrf: str, expires_at: datetime) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "display_name": user.display_name,
        "app_role": user.app_role,
        "must_change_password": user.must_change_password,
        "csrf_token": csrf,
        "session_expires_at": expires_at,
    }


def _open_session(response: Response, request: Request, new: svc.NewSession) -> None:
    set_cookie(
        response, request, SESSION_COOKIE, new.token, int(svc.SESSION_FOR.total_seconds()), "/"
    )
    response.delete_cookie(PENDING_COOKIE, path="/api/auth")


@public_router.post("/sign-in", response_model=schemas.SignInOut)
async def sign_in(
    data: schemas.SignInIn, request: Request, response: Response, db: AsyncSession = DB
):
    pending = await svc.password_step(db, data.username, data.password)
    set_cookie(response, request, PENDING_COOKIE, pending.token, 300, "/api/auth")
    return {"state": pending.state}


@public_router.post("/enrol/start", response_model=schemas.EnrolStartOut)
async def enrol_start(request: Request, db: AsyncSession = DB):
    started = await svc.start_enrolment(db, request.cookies.get(PENDING_COOKIE))
    return {"otpauth_uri": started.otpauth_uri, "qr_svg": started.qr_svg}


@public_router.post("/enrol/confirm", response_model=schemas.EnrolConfirmOut)
async def enrol_confirm(
    data: schemas.CodeIn, request: Request, response: Response, db: AsyncSession = DB
):
    if not data.code:
        raise Unauthenticated("That code is not valid.")
    new, codes = await svc.confirm_enrolment(db, request.cookies.get(PENDING_COOKIE), data.code)
    _open_session(response, request, new)
    return {**_me(new.user, new.csrf_token, new.expires_at), "recovery_codes": codes}


@public_router.post("/totp", response_model=schemas.MeOut)
async def totp_step(
    data: schemas.CodeIn, request: Request, response: Response, db: AsyncSession = DB
):
    new = await svc.totp_step(
        db, request.cookies.get(PENDING_COOKIE), data.code, data.recovery_code
    )
    _open_session(response, request, new)
    return _me(new.user, new.csrf_token, new.expires_at)


@public_router.get("/me", response_model=schemas.MeOut)
async def me(request: Request, principal: Principal = SESSION, db: AsyncSession = DB):
    found = await svc.resolve_session(db, request.cookies.get(SESSION_COOKIE, ""))
    assert found is not None
    session, user = found
    return _me(user, session.csrf_token, session.expires_at)


@public_router.post("/sign-out", status_code=204)
async def sign_out(response: Response, principal: Principal = SESSION, db: AsyncSession = DB):
    assert principal.session_id is not None
    await svc.sign_out(db, principal.session_id, principal.user_id)
    response.delete_cookie(SESSION_COOKIE, path="/")


@public_router.post("/password", status_code=204)
async def change_password(
    data: schemas.PasswordChange, principal: Principal = SESSION, db: AsyncSession = DB
):
    await users_svc.change_own_password(db, principal, data.current_password, data.new_password)
