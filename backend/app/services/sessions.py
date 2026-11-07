from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import AppRole, ClaudeSession, SessionTask, Task
from app.services import clock, events, permissions, projects, tasks
from app.services.common import apply_changes
from app.services.errors import Forbidden, NotFound
from app.services.principal import Principal

# An open session with no activity for this long is shown as "not closed" (TT-025, D7).
NOT_CLOSED_AFTER = timedelta(hours=12)


def status_of(row: ClaudeSession, now: datetime | None = None) -> str:
    if row.ended_at is not None:
        return "ended"
    last = row.last_active_at or row.started_at
    return "not_closed" if (now or clock.now()) - last > NOT_CLOSED_AFTER else "open"


def annotate(*rows: ClaudeSession) -> None:
    """Set the transient `status` that SessionOut reads."""
    now = clock.now()
    for row in rows:
        row.status = status_of(row, now)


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
    elif row.user_id != principal.user_id and principal.app_role != AppRole.admin.value:
        raise NotFound(missing)  # without a project: its owner and application admins only
    return row


def _require_owner(principal: Principal, row: ClaudeSession) -> None:
    """Notes, the end, activity and links come from the person whose session it is.

    Sessions recorded before owners existed (no user_id) stay writable as before."""
    if row.user_id is not None and row.user_id != principal.user_id:
        raise Forbidden("only the person whose Claude session this is can change it")


async def list_sessions(
    db: AsyncSession,
    principal: Principal,
    project_id: int | None = None,
    limit: int = 50,
    *,
    branch: str | None = None,
    status: str | None = None,
    since: datetime | None = None,
    until: datetime | None = None,
    owner_only: bool = False,
) -> list[ClaudeSession]:
    """`owner_only`: the caller's own sessions only, even for an application admin (Home, TT-065)."""
    stmt = select(ClaudeSession).order_by(ClaudeSession.started_at.desc()).limit(limit)
    if owner_only:
        stmt = stmt.where(ClaudeSession.user_id == principal.user_id)
    if branch:
        stmt = stmt.where(ClaudeSession.git_branch == branch)
    if since is not None:
        stmt = stmt.where(ClaudeSession.started_at >= since)
    if until is not None:
        stmt = stmt.where(ClaudeSession.started_at < until)
    if status:
        last = func.coalesce(ClaudeSession.last_active_at, ClaudeSession.started_at)
        cutoff = clock.now() - NOT_CLOSED_AFTER
        stmt = stmt.where(
            {
                "ended": ClaudeSession.ended_at.is_not(None),
                "open": ClaudeSession.ended_at.is_(None) & (last >= cutoff),
                "not_closed": ClaudeSession.ended_at.is_(None) & (last < cutoff),
            }[status]
        )
    if project_id is not None:
        await projects.get_project(db, principal, project_id)
        stmt = stmt.where(ClaudeSession.project_id == project_id)
    else:
        own = (
            ClaudeSession.user_id == principal.user_id
            if principal.app_role != AppRole.admin.value
            else ClaudeSession.id.is_not(None)
        )
        stmt = stmt.where(
            (ClaudeSession.project_id.is_(None) & own)
            | permissions.visible_clause(principal, ClaudeSession.project_id)
        )
    rows = list((await db.scalars(stmt)).all())
    annotate(*rows)
    return rows


async def start_session(
    db: AsyncSession, principal: Principal, data: schemas.SessionStart
) -> ClaudeSession:
    """Idempotent on external_session_id: a resumed session reuses its row and is open again."""
    permissions.require_not_auditor(principal)
    parent = None
    if data.parent_session_id is not None:  # a background agent (TT-027)
        parent = await get_session_row(db, principal, data.parent_session_id)
        _require_owner(principal, parent)
    if data.project_id is not None:
        await projects.get_project(db, principal, data.project_id, "write")
    fields = data.model_dump(exclude={"parent_session_id"})
    if parent is not None:
        fields["parent_id"] = parent.id
        if fields["project_id"] is None:
            fields["project_id"] = parent.project_id
    existing = await db.scalar(
        select(ClaudeSession).where(ClaudeSession.external_session_id == data.external_session_id)
    )
    now = clock.now()
    if existing:
        _require_owner(principal, existing)
        changes = data.model_dump(
            exclude_unset=True, exclude={"external_session_id", "parent_session_id"}
        )
        if parent is not None:
            changes["parent_id"] = parent.id
        apply_changes(existing, {k: v for k, v in changes.items() if v is not None})
        existing.ended_at = None
        existing.end_reason = None
        existing.user_id = existing.user_id or principal.user_id
        existing.last_active_at = max(existing.last_active_at or now, now)
        row = existing
    else:
        row = ClaudeSession(**fields, user_id=principal.user_id, started_at=now, last_active_at=now)
        db.add(row)
    await db.flush()
    events.record(db, "session", row.id, "started", principal)
    await db.commit()
    events.publish("session.updated", {"id": row.id}, row.project_id)
    annotate(row)
    return row


async def add_note(
    db: AsyncSession, principal: Principal, ref: int | str, data: schemas.SessionNote
) -> ClaudeSession:
    permissions.require_not_auditor(principal)
    row = await get_session_row(db, principal, ref)
    _require_owner(principal, row)
    row.notes = [*row.notes, {"at": datetime.now(UTC).isoformat(), "text": data.text}]
    events.record(db, "session", row.id, "note", principal)
    await db.commit()
    events.publish("session.updated", {"id": row.id}, row.project_id)
    annotate(row)
    return row


async def end_session(
    db: AsyncSession, principal: Principal, ref: int | str, data: schemas.SessionEnd
) -> ClaudeSession:
    permissions.require_not_auditor(principal)
    row = await get_session_row(db, principal, ref)
    _require_owner(principal, row)
    row.summary = data.summary or row.summary
    where = data.model_dump(include={"cwd", "git_branch", "git_commit", "transcript_path"})
    apply_changes(row, {k: v for k, v in where.items() if v is not None})
    if row.ended_at is None:  # ending twice keeps the first end
        row.ended_at = clock.now()
        row.end_reason = data.reason
    events.record(db, "session", row.id, "ended", principal)
    await db.commit()
    events.publish("session.updated", {"id": row.id}, row.project_id)
    annotate(row)
    return row


async def touch(db: AsyncSession, principal: Principal, ref: int | str) -> ClaudeSession:
    """The hook's Stop event: the session is still in use. Never moves backwards."""
    permissions.require_not_auditor(principal)
    row = await get_session_row(db, principal, ref)
    _require_owner(principal, row)
    now = clock.now()
    if row.last_active_at is None or now > row.last_active_at:
        row.last_active_at = now
        await db.commit()
    annotate(row)
    return row


async def link_task(
    db: AsyncSession, principal: Principal, ref: int | str, data: schemas.SessionLink
) -> ClaudeSession:
    permissions.require_not_auditor(principal)
    row = await get_session_row(db, principal, ref)
    _require_owner(principal, row)
    await tasks.get_task(db, principal, data.task_id)  # must be visible
    await db.execute(
        insert(SessionTask)
        .values(session_id=row.id, task_id=data.task_id, relation=data.relation.value)
        .on_conflict_do_nothing()
    )
    events.record(db, "session", row.id, "linked", principal, {"task_id": data.task_id})
    await db.commit()
    events.publish("session.updated", {"id": row.id}, row.project_id)
    annotate(row)
    return row


async def detail(db: AsyncSession, principal: Principal, ref: int | str) -> schemas.SessionDetail:
    row = await get_session_row(db, principal, ref)
    annotate(row)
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


async def sessions_for_task(
    db: AsyncSession, principal: Principal, task_id: int
) -> list[schemas.TaskSessionOut]:
    """The sessions that touched a task, newest first: what its dialog lists."""
    task = await tasks.get_task(db, principal, task_id)
    own = (
        ClaudeSession.user_id == principal.user_id
        if principal.app_role != AppRole.admin.value
        else ClaudeSession.id.is_not(None)
    )
    rows = await db.execute(
        select(ClaudeSession, SessionTask.relation)
        .join(SessionTask, SessionTask.session_id == ClaudeSession.id)
        .where(
            SessionTask.task_id == task.id,
            (ClaudeSession.project_id.is_(None) & own)
            | permissions.visible_clause(principal, ClaudeSession.project_id),
        )
        .order_by(ClaudeSession.started_at.desc(), SessionTask.relation)
    )
    now = clock.now()
    return [
        schemas.TaskSessionOut(
            id=row.id,
            external_session_id=row.external_session_id,
            title=row.title,
            relation=relation,
            status=status_of(row, now),
            started_at=row.started_at,
        )
        for row, relation in rows
    ]
