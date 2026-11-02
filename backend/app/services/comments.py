"""Comments on tasks."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Comment
from app.services import events, tasks
from app.services.errors import NotFound


async def list_comments(db: AsyncSession, task_id: int) -> list[Comment]:
    await tasks.get_task(db, task_id)
    stmt = select(Comment).where(Comment.task_id == task_id).order_by(Comment.id)
    return list((await db.scalars(stmt)).all())


async def add_comment(
    db: AsyncSession, task_id: int, data: schemas.CommentCreate, actor: str = "user"
) -> Comment:
    task = await tasks.get_task(db, task_id)
    comment = Comment(task_id=task.id, author=actor, body=data.body)
    db.add(comment)
    await db.flush()
    events.record(db, "task", task.id, "commented", actor)
    await db.commit()
    events.publish("comment.created", {"task_id": task.id, "project_id": task.project_id})
    return comment


async def delete_comment(db: AsyncSession, comment_id: int) -> None:
    comment = await db.get(Comment, comment_id)
    if comment is None:
        raise NotFound(f"comment {comment_id} not found")
    task = await tasks.get_task(db, comment.task_id)
    await db.delete(comment)
    await db.commit()
    events.publish("comment.deleted", {"task_id": task.id, "project_id": task.project_id})
