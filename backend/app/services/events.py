"""In-process pub/sub feeding the SSE endpoint, and the activity log. Single API process."""

import asyncio
from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ActivityLog
from app.services.principal import Principal

_subscribers: set[asyncio.Queue[dict]] = set()


def publish(
    event: str, data: dict, project_id: int | None = None, user_id: int | None = None
) -> None:
    """Tell every open stream. `project_id` says who may hear it (None: everyone signed in);
    `user_id` makes it one person's own event (TT-059), heard by nobody else."""
    item = {"event": event, "data": data, "project_id": project_id, "user_id": user_id}
    for queue in list(_subscribers):
        if queue.full():  # slow consumer: drop the oldest instead of blocking writers
            queue.get_nowait()
        queue.put_nowait(item)


async def subscribe() -> AsyncIterator[list[dict]]:
    """Batches of events in publish order: it waits for one, then takes whatever else is queued,
    so a burst is handled (and its access checked) once per batch (TT-045)."""
    queue: asyncio.Queue[dict] = asyncio.Queue(maxsize=100)
    _subscribers.add(queue)
    try:
        while True:
            batch = [await queue.get()]
            while not queue.empty():
                batch.append(queue.get_nowait())
            yield batch
    finally:
        _subscribers.discard(queue)


def record(
    db: AsyncSession,
    entity_type: str,
    entity_id: int,
    action: str,
    principal: Principal | None,
    payload: dict | None = None,
) -> None:
    """Add an activity row to the current transaction (caller commits).

    It names who acted (`actor_user_id`) and through what: `actor` is "claude" for the MCP
    endpoint and "user" otherwise. System actions (no principal) leave the user empty.
    """
    db.add(
        ActivityLog(
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            actor=principal.actor if principal else "user",
            actor_user_id=principal.user_id if principal else None,
            payload=payload or {},
        )
    )
