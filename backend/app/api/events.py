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
    async for batch in events.subscribe():
        # The person must see each project at this very moment: checked once per batch (TT-045).
        projects = {item["project_id"] for item in batch} - {None}
        visible = set()
        if projects:
            async with SessionLocal() as db:
                visible = await permissions.visible_projects(db, principal, projects)
        for item in batch:
            if item["project_id"] is None or item["project_id"] in visible:
                yield f"event: {item['event']}\ndata: {json.dumps(item['data'])}\n\n"


@router.get("/events")
async def stream_events(who: Principal = WHO) -> StreamingResponse:
    return StreamingResponse(
        _stream(who),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
