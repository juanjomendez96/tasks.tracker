from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import roadmap as svc
from app.services.principal import Principal

router = APIRouter(tags=["roadmap"])
DB = Depends(get_session)


@router.get("/projects/{ref}/roadmap", response_model=schemas.RoadmapOut)
async def roadmap(
    ref: str,
    board: str | None = None,
    months: int = svc.DEFAULT_MONTHS,
    tag: str | None = None,
    milestone: str | None = None,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """The plan of a project; project admins only. months: how long the window is (1 to 24);
    milestone: a milestone id, or "none" for tasks without one."""
    return await svc.build_roadmap(
        db, who, ref, board=board, months=months, tag=tag, milestone=milestone
    )
