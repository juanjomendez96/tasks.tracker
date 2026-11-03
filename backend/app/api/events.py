import json
from collections.abc import AsyncIterator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.auth import WHO
from app.db import SessionLocal
from app.services import events, permissions
from app.services.principal import Principal

router = APIRouter(tags=["events"])


async def _stream(principal: Principal) -> AsyncIterator[str]:
    yield ": connected\n\n"
    async for item in events.subscribe():
        project_id = item["project_id"]
        if project_id is not None:  # the person must see that project at this very moment
            async with SessionLocal() as db:
                if not await permissions.can_see(db, principal, project_id):
                    continue
        yield f"event: {item['event']}\ndata: {json.dumps(item['data'])}\n\n"


@router.get("/events")
async def stream_events(who: Principal = WHO) -> StreamingResponse:
    return StreamingResponse(
        _stream(who),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
