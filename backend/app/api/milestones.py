from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import milestones as svc
from app.services.principal import Principal

router = APIRouter(tags=["milestones"])
DB = Depends(get_session)


@router.get("/projects/{ref}/milestones", response_model=list[schemas.MilestoneOut])
async def list_milestones(ref: str, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_milestones(db, who, ref)


@router.post("/projects/{ref}/milestones", response_model=schemas.MilestoneOut, status_code=201)
async def create_milestone(
    ref: str, data: schemas.MilestoneIn, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.create_milestone(db, who, ref, data)


@router.patch("/milestones/{milestone_id}", response_model=schemas.MilestoneOut)
async def update_milestone(
    milestone_id: int, data: schemas.MilestoneUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_milestone(db, who, milestone_id, data)


@router.delete("/milestones/{milestone_id}", status_code=204)
async def delete_milestone(milestone_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.delete_milestone(db, who, milestone_id)
    return Response(status_code=204)
