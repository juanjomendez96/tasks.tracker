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
        # One person's own events (TT-059) go to that person only, whatever the project.
        projects = {i["project_id"] for i in batch if i.get("user_id") is None} - {None}
        visible = set()
        if projects:
            async with SessionLocal() as db:
                visible = await permissions.visible_projects(db, principal, projects)
        for item in batch:
            if item.get("user_id") is not None:
                heard = item["user_id"] == principal.user_id
            else:
                heard = item["project_id"] is None or item["project_id"] in visible
            if heard:
                yield f"event: {item['event']}\ndata: {json.dumps(item['data'])}\n\n"


@router.get("/events")
async def stream_events(who: Principal = WHO) -> StreamingResponse:
    return StreamingResponse(
        _stream(who),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
