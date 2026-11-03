"""Link the tasks Claude touches to the Claude session they were touched in (TT-025, D3).

Called by the task and comment services inside their own transaction, after the change and before
their commit. It only reads and writes session rows, so it needs no access check of its own: the
caller has already been allowed to make the change.
"""

from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ClaudeSession, SessionTask
from app.services import clock
from app.services.principal import Principal

NOT_CLOSED_AFTER_HOURS = 12  # the same rule as sessions.NOT_CLOSED_AFTER


async def link_from_change(
    db: AsyncSession, principal: Principal, task_id: int, relation: str
) -> None:
    """On the claude channel, link the task to the person's most recent open session, once per
    relation, and mark that session active. Anything else (ui, api, no open session) does nothing."""
    if principal.channel != "claude":
        return
    now = clock.now()
    last = func.coalesce(ClaudeSession.last_active_at, ClaudeSession.started_at)
    session = await db.scalar(
        select(ClaudeSession)
        .where(
            ClaudeSession.user_id == principal.user_id,
            ClaudeSession.ended_at.is_(None),
            last >= now - timedelta(hours=NOT_CLOSED_AFTER_HOURS),
        )
        .order_by(last.desc(), ClaudeSession.started_at.desc())
        .limit(1)
    )
    if session is None:
        return
    await db.execute(
        insert(SessionTask)
        .values(session_id=session.id, task_id=task_id, relation=relation)
        .on_conflict_do_nothing()
    )
    if session.last_active_at is None or now > session.last_active_at:
        session.last_active_at = now
