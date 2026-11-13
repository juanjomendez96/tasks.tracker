"""Images of tasks and ideas (TT-071). Uploads are the raw bytes as the request body."""

import uuid

from fastapi import APIRouter, Depends, Request
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import images as svc
from app.services.principal import Principal

router = APIRouter(tags=["images"])
DB = Depends(get_session)
HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": "private, max-age=86400",
}


async def _body(request: Request) -> bytes:
    """The body, read only up to one byte past the limit (the service refuses it)."""
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > svc.MAX_BYTES:
            break
    return bytes(data)


def _out(row) -> schemas.ImageOut:
    return schemas.ImageOut(
        id=row.id,
        url=svc.url_of(row.id),
        content_type=row.content_type,
        width=row.width,
        height=row.height,
        size=row.size,
    )


@router.post("/tasks/{task_id}/images", response_model=schemas.ImageOut, status_code=201)
async def add_task_image(
    task_id: int, request: Request, db: AsyncSession = DB, who: Principal = WHO
):
    """An image for the task (PNG, JPEG, GIF or WebP, at most 10 MB), as the raw request body."""
    return _out(await svc.add_to_task(db, who, task_id, await _body(request)))


@router.post("/ideas/{idea_id}/images", response_model=schemas.ImageOut, status_code=201)
async def add_idea_image(
    idea_id: int, request: Request, db: AsyncSession = DB, who: Principal = WHO
):
    """An image for the idea (PNG, JPEG, GIF or WebP, at most 10 MB), as the raw request body."""
    return _out(await svc.add_to_idea(db, who, idea_id, await _body(request)))


@router.get("/images/{image_id}", response_class=FileResponse)
async def get_image(image_id: uuid.UUID, db: AsyncSession = DB, who: Principal = WHO):
    """The image, for people who can see its task or idea."""
    row = await svc.read(db, who, image_id)
    return FileResponse(svc.path_of(row.id), media_type=row.content_type, headers=HEADERS)
