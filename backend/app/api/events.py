import json
from collections.abc import AsyncIterator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.services import events

router = APIRouter(tags=["events"])


async def _stream() -> AsyncIterator[str]:
    yield ": connected\n\n"
    async for item in events.subscribe():
        yield f"event: {item['event']}\ndata: {json.dumps(item['data'])}\n\n"


@router.get("/events")
async def stream_events() -> StreamingResponse:
    return StreamingResponse(
        _stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
