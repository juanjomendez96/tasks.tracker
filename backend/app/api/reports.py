"""Scheduled analytics reports (TT-023). Thin: the rules live in services/reports.py."""

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import reports as svc
from app.services.principal import Principal

router = APIRouter(prefix="/projects/{ref}/reports", tags=["reports"])
DB = Depends(get_session)


@router.get("/schedules", response_model=list[schemas.ReportScheduleOut])
async def list_schedules(ref: str, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_schedules(db, who, ref)


@router.post("/schedules", response_model=schemas.ReportScheduleOut, status_code=201)
async def create_schedule(
    ref: str, data: schemas.ReportScheduleIn, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.create_schedule(db, who, ref, data)


@router.patch("/schedules/{schedule_id}", response_model=schemas.ReportScheduleOut)
async def update_schedule(
    ref: str,
    schedule_id: int,
    data: schemas.ReportScheduleUpdate,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    return await svc.update_schedule(db, who, ref, schedule_id, data)


@router.delete("/schedules/{schedule_id}", status_code=204)
async def delete_schedule(ref: str, schedule_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.delete_schedule(db, who, ref, schedule_id)
    return Response(status_code=204)


@router.post("/schedules/{schedule_id}/run", response_model=schemas.ReportRunOut, status_code=201)
async def run_now(ref: str, schedule_id: int, db: AsyncSession = DB, who: Principal = WHO):
    """Make a run at once, to try the schedule."""
    return await svc.run_now(db, who, ref, schedule_id)


@router.get("/runs", response_model=list[schemas.ReportRunOut])
async def list_runs(
    ref: str, schedule: int | None = None, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.list_runs(db, who, ref, schedule)


@router.get("/runs/{run_id}", response_model=schemas.ReportRunDetail)
async def get_run(ref: str, run_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.get_run(db, who, ref, run_id)


@router.get("/runs/{run_id}/files/{name}")
async def run_file(ref: str, run_id: int, name: str, db: AsyncSession = DB, who: Principal = WHO):
    text = await svc.run_file(db, who, ref, run_id, name)
    return Response(
        content=text.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )
