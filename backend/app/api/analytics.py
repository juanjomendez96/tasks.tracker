from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import analytics as svc
from app.services.principal import Principal

router = APIRouter(tags=["analytics"])
DB = Depends(get_session)


@router.get("/projects/{ref}/analytics", response_model=schemas.KpisOut)
async def analytics(
    ref: str,
    period: int = 30,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """All KPIs of a project; project admins only. period: 7, 30 or 90 days."""
    return await svc.kpis(db, who, ref, period=period, board=board, tag=tag, tz=tz)
