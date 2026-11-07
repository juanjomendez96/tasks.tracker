"""The signed-in person's own preferences (TT-040). Thin: the rules live in services/preferences.py."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import preferences as svc
from app.services.principal import Principal

router = APIRouter(prefix="/me", tags=["me"])
DB = Depends(get_session)


@router.get("/preferences", response_model=schemas.PreferencesOut)
async def get_preferences(db: AsyncSession = DB, who: Principal = WHO):
    return await svc.get_preferences(db, who)


@router.patch("/preferences", response_model=schemas.PreferencesOut)
async def update_preferences(
    data: schemas.PreferencesIn, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_preferences(db, who, data.model_dump(exclude_unset=True))
