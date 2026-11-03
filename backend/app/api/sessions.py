from datetime import UTC, date, datetime, time, timedelta
from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import sessions as svc
from app.services.principal import Principal

router = APIRouter(prefix="/sessions", tags=["sessions"])
DB = Depends(get_session)


@router.get("", response_model=list[schemas.SessionOut])
async def list_sessions(
    project: int | None = None,
    limit: int = 50,
    branch: str | None = None,
    status: Literal["open", "ended", "not_closed"] | None = None,
    since: date | None = None,  # first day, inclusive
    until: date | None = None,  # last day, inclusive
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    def day(d: date) -> datetime:
        return datetime.combine(d, time.min, tzinfo=UTC)

    return await svc.list_sessions(
        db,
        who,
        project,
        limit,
        branch=branch,
        status=status,
        since=day(since) if since else None,
        until=day(until) + timedelta(days=1) if until else None,
    )


@router.post("", response_model=schemas.SessionOut, status_code=201)
async def start_session(data: schemas.SessionStart, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.start_session(db, who, data)


@router.get("/{ref}", response_model=schemas.SessionDetail)
async def get_session_detail(ref: str, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.detail(db, who, ref)


@router.post("/{ref}/notes", response_model=schemas.SessionOut)
async def add_note(
    ref: str, data: schemas.SessionNote, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.add_note(db, who, ref, data)


@router.post("/{ref}/end", response_model=schemas.SessionOut)
async def end_session(
    ref: str, data: schemas.SessionEnd, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.end_session(db, who, ref, data)


@router.post("/{ref}/tasks", response_model=schemas.SessionOut)
async def link_task(
    ref: str, data: schemas.SessionLink, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.link_task(db, who, ref, data)


@router.post("/{ref}/activity", response_model=schemas.SessionOut)
async def touch_session(ref: str, db: AsyncSession = DB, who: Principal = WHO):
    """The Claude Code Stop hook: the session is still in use."""
    return await svc.touch(db, who, ref)
