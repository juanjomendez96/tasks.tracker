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
    tag: str | None = None,
    milestone: str | None = None,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """The plan of a project; project admins only. The window runs from the earliest to the latest
    of today, the bars and the milestones; milestone: a milestone id, or "none" for tasks without one.
    `months` was removed (TT-073) and is ignored, like any unknown query parameter."""
    return await svc.build_roadmap(db, who, ref, board=board, tag=tag, milestone=milestone)
