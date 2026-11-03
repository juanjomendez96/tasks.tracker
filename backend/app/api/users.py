"""User administration for application admins. Thin: the rules live in services/users.py."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import users as svc
from app.services.principal import Principal

router = APIRouter(prefix="/users", tags=["users"])
DB = Depends(get_session)


@router.get("", response_model=list[schemas.UserOut])
async def list_users(db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_users(db, who)


@router.post("", response_model=schemas.UserOut, status_code=201)
async def create_user(data: schemas.UserCreate, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.create_user(db, who, data)


@router.patch("/{user_id}", response_model=schemas.UserOut)
async def update_user(
    user_id: int, data: schemas.UserUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_user(db, who, user_id, data)


@router.post("/{user_id}/remove", response_model=schemas.UserOut)
async def remove_user(user_id: int, db: AsyncSession = DB, who: Principal = WHO):
    """Take a disabled user out of every project and board; the account row stays."""
    return await svc.remove_user(db, who, user_id)


@router.post("/{user_id}/password-reset", response_model=schemas.UserOut)
async def reset_password(
    user_id: int, data: schemas.PasswordReset, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.reset_password(db, who, user_id, data.password)


@router.post("/{user_id}/mfa-reset", response_model=schemas.UserOut)
async def reset_mfa(user_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.reset_mfa(db, who, user_id)
