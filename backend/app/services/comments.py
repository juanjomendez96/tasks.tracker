"""Comments on tasks and on canvas notes (a comment belongs to exactly one of them)."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Comment
from app.services import canvas, events, notifications, session_links, tasks
from app.services.errors import NotFound
from app.services.principal import Principal


async def list_comments(db: AsyncSession, principal: Principal, task_id: int) -> list[Comment]:
    await tasks.get_task(db, principal, task_id)
    stmt = select(Comment).where(Comment.task_id == task_id).order_by(Comment.id)
    return list((await db.scalars(stmt)).all())


async def add_comment(
    db: AsyncSession, principal: Principal, task_id: int, data: schemas.CommentCreate
) -> Comment:
    """Reviewers and above may comment; auditors only read."""
    task = await tasks.get_task(db, principal, task_id, "comment")
    comment = Comment(task_id=task.id, author=principal.actor, body=data.body)
    db.add(comment)
    await db.flush()
    events.record(db, "task", task.id, "commented", principal)
    recipients = await notifications.notify_mentions(db, principal, task, comment)
    await session_links.link_from_change(db, principal, task.id, "worked_on")
    await db.commit()
    events.publish(
        "comment.created", {"task_id": task.id, "project_id": task.project_id}, task.project_id
    )
    notifications.announce(recipients)
    return comment


async def list_note_comments(db: AsyncSession, principal: Principal, note_id: int) -> list[Comment]:
    await canvas.get_note(db, principal, note_id)
    stmt = select(Comment).where(Comment.note_id == note_id).order_by(Comment.id)
    return list((await db.scalars(stmt)).all())


async def add_note_comment(
    db: AsyncSession, principal: Principal, note_id: int, data: schemas.CommentCreate
) -> Comment:
    """Same rule as for tasks: reviewers and above may comment; auditors only read."""
    note = await canvas.get_note(db, principal, note_id, "comment")
    comment = Comment(note_id=note.id, author=principal.actor, body=data.body)
    db.add(comment)
    await db.flush()
    events.record(db, "note", note.id, "commented", principal, {"project_id": note.project_id})
    await db.commit()
    events.publish(
        "comment.created", {"note_id": note.id, "project_id": note.project_id}, note.project_id
    )
    return comment


async def delete_comment(db: AsyncSession, principal: Principal, comment_id: int) -> None:
    comment = await db.get(Comment, comment_id)
    if comment is None:
        raise NotFound(f"comment {comment_id} not found")
    try:
        if comment.note_id is not None:
            note = await canvas.get_note(db, principal, comment.note_id, "write")
            target = {"note_id": note.id}
            project_id = note.project_id
        else:
            task = await tasks.get_task(db, principal, comment.task_id, "write")
            target = {"task_id": task.id}
            project_id = task.project_id
    except NotFound:
        raise NotFound(f"comment {comment_id} not found") from None
    await db.delete(comment)
    await db.commit()
    events.publish("comment.deleted", {**target, "project_id": project_id}, project_id)
