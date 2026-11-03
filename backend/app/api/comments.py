from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import comments as svc
from app.services.principal import Principal

router = APIRouter(tags=["comments"])
DB = Depends(get_session)


@router.get("/tasks/{task_id}/comments", response_model=list[schemas.CommentOut])
async def list_comments(task_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_comments(db, who, task_id)


@router.post("/tasks/{task_id}/comments", response_model=schemas.CommentOut, status_code=201)
async def add_comment(
    task_id: int, data: schemas.CommentCreate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.add_comment(db, who, task_id, data)


@router.delete("/comments/{comment_id}", status_code=204)
async def delete_comment(comment_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.delete_comment(db, who, comment_id)
    return Response(status_code=204)
