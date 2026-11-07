"""In-app notifications (TT-059, ADR-0015): only `mention` so far, built to take more kinds.

A notification belongs to its recipient alone: it is listed, marked read and announced live only to
them. It is written in the transaction of the change that causes it (a comment), and access to its task
is checked when it is read, so someone who lost access sees "a task you can no longer see". Rows older
than `KEEP` are deleted by the scheduler's tick.
"""

import re
from datetime import timedelta

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Comment, Notification, Task, User
from app.services import clock, events, permissions, tasks
from app.services.principal import Principal

KEEP = timedelta(days=90)
MENTION_KIND = "mention"
# `@name`, not inside a word or an e-mail address. Usernames are [a-z0-9._-]{3,40}, stored lower-case.
MENTION = re.compile(r"(?<![\w@.])@([A-Za-z0-9._-]{3,40})")


def mentioned(text: str) -> set[str]:
    """The usernames a text may mention: each `@name` lower-cased, and the same name without the
    full stop (or dash) that ends a sentence, so that "ask @ana." finds ana."""
    names = set()
    for match in MENTION.finditer(text):
        name = match.group(1).lower()
        names |= {name, name.rstrip("._-")}
    return names


async def _mentionable_users(db: AsyncSession, project_id: int) -> list[User]:
    """Who can be mentioned on a project's tasks: its enabled readers (on a personal project only
    the owner), by username."""
    readers = await permissions.readers(db, project_id)
    rows = await db.scalars(
        select(User).where(User.id.in_(readers), User.disabled_at.is_(None)).order_by(User.username)
    )
    return list(rows)


async def mentionable(db: AsyncSession, principal: Principal, task_id: int) -> list[User]:
    """The mention picker's people for a task the caller can read (404 otherwise)."""
    task = await tasks.get_task(db, principal, task_id)
    return await _mentionable_users(db, task.project_id)


async def notify_mentions(
    db: AsyncSession, principal: Principal, task: Task, comment: Comment
) -> list[int]:
    """Add a `mention` for each person the comment mentions who can read the task's project, except
    the author. Anyone else stays plain text, silently (no refusal tells who exists). The caller
    commits, then calls `announce` with the result."""
    names = mentioned(comment.body)
    if not names:
        return []
    people = [
        u
        for u in await _mentionable_users(db, task.project_id)
        if u.username in names and u.id != principal.user_id
    ]
    now = clock.now()
    for person in people:
        db.add(
            Notification(
                user_id=person.id,
                kind=MENTION_KIND,
                actor=principal.actor,
                actor_user_id=principal.user_id,
                task_id=task.id,
                comment_id=comment.id,
                created_at=now,
            )
        )
    return [p.id for p in people]


def announce(recipients: list[int]) -> None:
    """Tell each recipient's open pages, and nobody else's (after the commit)."""
    for user_id in recipients:
        events.publish("notification.created", {}, user_id=user_id)


async def _unread(db: AsyncSession, principal: Principal) -> int:
    return await db.scalar(
        select(func.count())
        .select_from(Notification)
        .where(Notification.user_id == principal.user_id, Notification.read_at.is_(None))
    )


async def list_mine(
    db: AsyncSession,
    principal: Principal,
    limit: int = 20,
    before: int | None = None,
    unread_only: bool = False,
) -> schemas.NotificationsOut:
    """The caller's notifications, newest first; a task they cannot see now is not named."""
    stmt = select(Notification).where(Notification.user_id == principal.user_id)
    if before is not None:
        stmt = stmt.where(Notification.id < before)
    if unread_only:
        stmt = stmt.where(Notification.read_at.is_(None))
    rows = list(await db.scalars(stmt.order_by(Notification.id.desc()).limit(limit)))
    task_ids = {n.task_id for n in rows if n.task_id is not None}
    found = {}
    if task_ids:
        found = {
            t.id: (t, board)
            for t, board in await db.execute(
                select(Task, Board.slug)
                .join(Column, Column.id == Task.column_id)
                .join(Board, Board.id == Column.board_id)
                .where(Task.id.in_(task_ids))
            )
        }
    visible = await permissions.visible_projects(
        db, principal, {t.project_id for t, _ in found.values()}
    )
    items = []
    for n in rows:
        task, board = found.get(n.task_id, (None, None))
        seen = task is not None and task.project_id in visible
        items.append(
            schemas.NotificationOut(
                id=n.id,
                kind=n.kind,
                actor=n.actor,
                actor_username=n.actor_user.username if n.actor_user else None,
                created_at=n.created_at,
                read_at=n.read_at,
                access=seen,
                comment_id=n.comment_id if seen else None,
                task=schemas.NotificationTask(
                    id=task.id,
                    key=task.key,
                    title=task.title,
                    project_slug=task.project.slug,
                    board_slug=board,
                )
                if seen
                else None,
            )
        )
    return schemas.NotificationsOut(items=items, unread=await _unread(db, principal))


async def mark_read(
    db: AsyncSession, principal: Principal, ids: list[int] | None = None, all: bool = False
) -> int:
    """Mark the caller's own notifications read (ids of other people's are ignored); returns how
    many of theirs are still unread."""
    stmt = update(Notification).where(
        Notification.user_id == principal.user_id, Notification.read_at.is_(None)
    )
    if not all:
        stmt = stmt.where(Notification.id.in_(ids or []))
    await db.execute(stmt.values(read_at=clock.now()))
    await db.commit()
    events.publish("notification.read", {}, user_id=principal.user_id)
    return await _unread(db, principal)


async def prune(db: AsyncSession) -> int:
    """Delete every notification older than `KEEP` (the scheduler's tick); returns how many."""
    done = await db.execute(
        delete(Notification).where(Notification.created_at < clock.now() - KEEP)
    )
    await db.commit()
    return done.rowcount
