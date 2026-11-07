from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import ideas as svc
from app.services.principal import Principal

router = APIRouter(prefix="/ideas", tags=["ideas"])
DB = Depends(get_session)


@router.get("", response_model=list[schemas.IdeaOut])
async def list_ideas(
    project: int | None = None,
    status: str | None = None,
    tag: str | None = None,
    sort: str = "newest",
    inventor: str | None = None,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """status: new | exploring | promoted | discarded | open (new + exploring).
    inventor: a username (TT-058)."""
    return await svc.list_ideas(db, who, project, status, tag, sort, inventor)


@router.get("/counts", response_model=schemas.IdeaCountsOut)
async def idea_counts(
    project: int | None = None,
    tag: str | None = None,
    inventor: str | None = None,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """Ideas per status, plus open, all and done, with the list's filters (TT-058)."""
    return await svc.counts(db, who, project, tag, inventor)


@router.post("", response_model=schemas.IdeaOut, status_code=201)
async def create_idea(data: schemas.IdeaCreate, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.create_idea(db, who, data)


@router.get("/{idea_id}", response_model=schemas.IdeaDetail)
async def get_idea(idea_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.idea_detail(db, who, idea_id)


@router.get("/{idea_id}/inventors", response_model=list[schemas.CandidateOut])
async def idea_inventors(idea_id: int, db: AsyncSession = DB, who: Principal = WHO):
    """Who can be named as the idea's inventor (TT-047): the project's members."""
    return await svc.inventors(db, who, idea_id)


@router.patch("/{idea_id}", response_model=schemas.IdeaOut)
async def update_idea(
    idea_id: int, data: schemas.IdeaUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_idea(db, who, idea_id, data)


@router.delete("/{idea_id}", status_code=204)
async def delete_idea(idea_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.delete_idea(db, who, idea_id)
    return Response(status_code=204)


@router.post("/{idea_id}/promote", response_model=list[schemas.TaskOut])
async def promote_idea(
    idea_id: int, data: schemas.IdeaPromote, db: AsyncSession = DB, who: Principal = WHO
):
    """One task, or one per entry in `titles`, on a board of the idea's project."""
    _, created = await svc.promote_idea(db, who, idea_id, data)
    return created
