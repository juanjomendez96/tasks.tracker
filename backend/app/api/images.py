"""Images of tasks and ideas (TT-071). Uploads are the raw bytes as the request body; the service
checks access before it reads them."""

import uuid

from fastapi import APIRouter, Depends, Request, Response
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
    # Revalidate every time, so access is checked again; the ETag makes that a cheap 304.
    "Cache-Control": "private, no-cache",
}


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
    return _out(await svc.add_to_task(db, who, task_id, request.stream()))


@router.post("/ideas/{idea_id}/images", response_model=schemas.ImageOut, status_code=201)
async def add_idea_image(
    idea_id: int, request: Request, db: AsyncSession = DB, who: Principal = WHO
):
    """An image for the idea (PNG, JPEG, GIF or WebP, at most 10 MB), as the raw request body."""
    return _out(await svc.add_to_idea(db, who, idea_id, request.stream()))


@router.get("/images/{image_id}", response_class=FileResponse)
async def get_image(
    image_id: uuid.UUID, request: Request, db: AsyncSession = DB, who: Principal = WHO
):
    """The image, for people who can see its task or idea. Its id never changes, so it is the ETag."""
    row = await svc.read(db, who, image_id)
    headers = {**HEADERS, "ETag": f'"{row.id.hex}"'}
    wanted = [t.strip() for t in request.headers.get("if-none-match", "").split(",")]
    if headers["ETag"] in wanted:
        return Response(status_code=304, headers=headers)
    return FileResponse(svc.path_of(row.id), media_type=row.content_type, headers=headers)
