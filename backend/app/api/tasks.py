import json

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import sessions as session_svc
from app.services import tasks as svc
from app.services.principal import Principal

router = APIRouter(prefix="/tasks", tags=["tasks"])
DB = Depends(get_session)


@router.get("", response_model=list[schemas.TaskOut])
async def search_tasks(
    project: int | None = None,
    board: int | None = None,
    column: int | None = None,
    tag: str | None = None,
    q: str | None = None,
    priority: str | None = None,
    fields: str | None = None,  # JSON object, e.g. {"skill": "fastapi"}
    limit: int = 100,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    try:
        field_values = json.loads(fields) if fields else None
    except json.JSONDecodeError:
        raise HTTPException(422, "fields must be a JSON object") from None
    if field_values is not None and not isinstance(field_values, dict):
        raise HTTPException(422, "fields must be a JSON object")
    return await svc.search_tasks(
        db,
        who,
        project,
        column,
        tag,
        q,
        limit,
        board_id=board,
        priority=priority,
        field_values=field_values,
    )


@router.post("", response_model=schemas.TaskOut, status_code=201)
async def create_task(data: schemas.TaskCreate, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.create_task(db, who, data)


@router.get("/{task_id}", response_model=schemas.TaskOut)
async def get_task(task_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.get_task_annotated(db, who, task_id)


@router.get("/{task_id}/subtasks", response_model=list[schemas.SubtaskOut])
async def task_subtasks(task_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_subtasks(db, who, task_id)


@router.get("/{task_id}/parent", response_model=schemas.TaskRef | None)
async def task_parent(task_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.get_parent(db, who, task_id)


@router.get("/{task_id}/sessions", response_model=list[schemas.TaskSessionOut])
async def task_sessions(task_id: int, db: AsyncSession = DB, who: Principal = WHO):
    """The Claude sessions that touched this task (TT-025)."""
    return await session_svc.sessions_for_task(db, who, task_id)


@router.get("/{task_id}/activity", response_model=list[schemas.ActivityOut])
async def task_activity(task_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_activity(db, who, task_id)


@router.patch("/{task_id}", response_model=schemas.TaskOut)
async def update_task(
    task_id: int, data: schemas.TaskUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_task(db, who, task_id, data)


@router.post("/{task_id}/move", response_model=schemas.TaskOut)
async def move_task(
    task_id: int, data: schemas.TaskMove, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.move_task(db, who, task_id, data)


@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.delete_task(db, who, task_id)
    return Response(status_code=204)
