from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import links as svc
from app.services.principal import Principal

router = APIRouter(tags=["links"])
DB = Depends(get_session)


@router.get("/tasks/{task_id}/links", response_model=list[schemas.TaskLinkOut])
async def list_links(task_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_links(db, who, task_id)


@router.post("/tasks/{task_id}/links", response_model=schemas.TaskLinkOut, status_code=201)
async def add_link(
    task_id: int, data: schemas.LinkCreate, db: AsyncSession = DB, who: Principal = WHO
):
    """`kind` is how this task relates to `other_id`, e.g. blocked_by or caused_by."""
    return await svc.add_link(db, who, task_id, data)


@router.get("/projects/{project_id}/task-refs", response_model=list[schemas.TaskRef])
async def search_task_refs(
    project_id: int,
    q: str = "",
    exclude: int | None = None,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """Title search over a project's tasks, with their board and column (link picker)."""
    return await svc.search_refs(db, who, project_id, q, exclude)


@router.delete("/links/{link_id}", status_code=204)
async def remove_link(link_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.remove_link(db, who, link_id)
    return Response(status_code=204)
