"""In-process pub/sub feeding the SSE endpoint. Single API process, so no broker needed."""

import asyncio
from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ActivityLog

_subscribers: set[asyncio.Queue[dict]] = set()


def publish(event: str, data: dict) -> None:
    for queue in list(_subscribers):
        if queue.full():  # slow consumer: drop the oldest instead of blocking writers
            queue.get_nowait()
        queue.put_nowait({"event": event, "data": data})


async def subscribe() -> AsyncIterator[dict]:
    queue: asyncio.Queue[dict] = asyncio.Queue(maxsize=100)
    _subscribers.add(queue)
    try:
        while True:
            yield await queue.get()
    finally:
        _subscribers.discard(queue)


def record(
    db: AsyncSession,
    entity_type: str,
    entity_id: int,
    action: str,
    actor: str,
    payload: dict | None = None,
) -> None:
    """Add an activity row to the current transaction (caller commits)."""
    db.add(
        ActivityLog(
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            actor=actor,
            payload=payload or {},
        )
    )
