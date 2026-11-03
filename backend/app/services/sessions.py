from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import ClaudeSession, SessionTask, Task
from app.services import events, permissions, projects, tasks
from app.services.common import apply_changes
from app.services.errors import NotFound
from app.services.principal import Principal


async def get_session_row(db: AsyncSession, principal: Principal, ref: int | str) -> ClaudeSession:
    """Resolve by internal id or external (Claude) session id.

    A session that belongs to a project the person cannot see does not exist for them."""
    if isinstance(ref, int) or str(ref).isdigit():
        row = await db.get(ClaudeSession, int(ref))
    else:
        row = await db.scalar(select(ClaudeSession).where(ClaudeSession.external_session_id == ref))
    missing = f"session {ref!r} not found"
    if row is None:
        raise NotFound(missing)
    if row.project_id is not None:
        await permissions.authorize(db, principal, row.project_id, "read", missing=missing)
    return row


async def list_sessions(
    db: AsyncSession, principal: Principal, project_id: int | None = None, limit: int = 50
) -> list[ClaudeSession]:
    stmt = select(ClaudeSession).order_by(ClaudeSession.started_at.desc()).limit(limit)
    if project_id is not None:
        await projects.get_project(db, principal, project_id)
        stmt = stmt.where(ClaudeSession.project_id == project_id)
    else:
        stmt = stmt.where(
            ClaudeSession.project_id.is_(None)
            | permissions.visible_clause(principal, ClaudeSession.project_id)
        )
    return list((await db.scalars(stmt)).all())


async def start_session(
    db: AsyncSession, principal: Principal, data: schemas.SessionStart
) -> ClaudeSession:
    """Idempotent on external_session_id: a resumed session reuses its row."""
    permissions.require_not_auditor(principal)
    if data.project_id is not None:
        await projects.get_project(db, principal, data.project_id, "write")
    existing = await db.scalar(
        select(ClaudeSession).where(ClaudeSession.external_session_id == data.external_session_id)
    )
    if existing:
        changes = data.model_dump(exclude_unset=True, exclude={"external_session_id"})
        apply_changes(existing, {k: v for k, v in changes.items() if v is not None})
        existing.ended_at = None
        row = existing
    else:
        row = ClaudeSession(**data.model_dump())
        db.add(row)
    await db.flush()
    events.record(db, "session", row.id, "started", principal)
    await db.commit()
    events.publish("session.updated", {"id": row.id}, row.project_id)
    return row


async def add_note(
    db: AsyncSession, principal: Principal, ref: int | str, data: schemas.SessionNote
) -> ClaudeSession:
    permissions.require_not_auditor(principal)
    row = await get_session_row(db, principal, ref)
    row.notes = [*row.notes, {"at": datetime.now(UTC).isoformat(), "text": data.text}]
    events.record(db, "session", row.id, "note", principal)
    await db.commit()
    events.publish("session.updated", {"id": row.id}, row.project_id)
    return row


async def end_session(
    db: AsyncSession, principal: Principal, ref: int | str, data: schemas.SessionEnd
) -> ClaudeSession:
    permissions.require_not_auditor(principal)
    row = await get_session_row(db, principal, ref)
    row.summary = data.summary or row.summary
    row.ended_at = datetime.now(UTC)
    events.record(db, "session", row.id, "ended", principal)
    await db.commit()
    events.publish("session.updated", {"id": row.id}, row.project_id)
    return row


async def link_task(
    db: AsyncSession, principal: Principal, ref: int | str, data: schemas.SessionLink
) -> ClaudeSession:
    permissions.require_not_auditor(principal)
    row = await get_session_row(db, principal, ref)
    await tasks.get_task(db, principal, data.task_id)  # must be visible
    await db.execute(
        insert(SessionTask)
        .values(session_id=row.id, task_id=data.task_id, relation=data.relation.value)
        .on_conflict_do_nothing()
    )
    events.record(db, "session", row.id, "linked", principal, {"task_id": data.task_id})
    await db.commit()
    events.publish("session.updated", {"id": row.id}, row.project_id)
    return row


async def detail(db: AsyncSession, principal: Principal, ref: int | str) -> schemas.SessionDetail:
    row = await get_session_row(db, principal, ref)
    linked = await db.execute(
        select(SessionTask.task_id, Task.title, SessionTask.relation)
        .join(Task, Task.id == SessionTask.task_id)
        .where(
            SessionTask.session_id == row.id,
            permissions.visible_clause(principal, Task.project_id),
        )
    )
    base = schemas.SessionOut.model_validate(row).model_dump()
    tasks = [{"task_id": t, "title": title, "relation": rel} for t, title, rel in linked]
    return schemas.SessionDetail(**base, tasks=tasks)
