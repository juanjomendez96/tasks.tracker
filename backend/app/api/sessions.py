from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.db import get_session
from app.services import sessions as svc

router = APIRouter(prefix="/sessions", tags=["sessions"])
DB = Depends(get_session)


@router.get("", response_model=list[schemas.SessionOut])
async def list_sessions(project: int | None = None, limit: int = 50, db: AsyncSession = DB):
    return await svc.list_sessions(db, project, limit)


@router.post("", response_model=schemas.SessionOut, status_code=201)
async def start_session(data: schemas.SessionStart, db: AsyncSession = DB):
    return await svc.start_session(db, data, actor="user")


@router.get("/{ref}", response_model=schemas.SessionDetail)
async def get_session_detail(ref: str, db: AsyncSession = DB):
    return await svc.detail(db, ref)


@router.post("/{ref}/notes", response_model=schemas.SessionOut)
async def add_note(ref: str, data: schemas.SessionNote, db: AsyncSession = DB):
    return await svc.add_note(db, ref, data, actor="user")


@router.post("/{ref}/end", response_model=schemas.SessionOut)
async def end_session(ref: str, data: schemas.SessionEnd, db: AsyncSession = DB):
    return await svc.end_session(db, ref, data, actor="user")


@router.post("/{ref}/tasks", response_model=schemas.SessionOut)
async def link_task(ref: str, data: schemas.SessionLink, db: AsyncSession = DB):
    return await svc.link_task(db, ref, data, actor="user")
