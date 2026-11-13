"""Images of tasks and ideas (TT-071, ADR-0018, ADR-0019).

An upload is decoded and re-encoded with Pillow, so only pixels (and the colour profile) are kept:
no EXIF, XMP, comments or bytes after the image. The file is `<id.hex>` in the images directory;
the client's name and type are never used. Reading goes through the owner's own access check.
"""

import asyncio
import io
import re
import shutil
import uuid
from pathlib import Path

from PIL import Image, ImageOps, ImageSequence
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Idea, Task
from app.models import Image as ImageRow
from app.services import events, ideas, tasks
from app.services.errors import Invalid, NotFound, TooLarge
from app.services.principal import Principal

MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 40_000_000  # per frame
MAX_TOTAL_PIXELS = 100_000_000  # over every frame: all are held decoded (up to 4 bytes each)
FORMATS = {"PNG": "image/png", "JPEG": "image/jpeg", "GIF": "image/gif", "WEBP": "image/webp"}
ONLY = "Only PNG, JPEG, GIF or WebP images can be added"
TOO_MANY_PIXELS = "This image has too many pixels"
URL = re.compile(r"/api/images/([0-9a-f]{32})\b")

Image.MAX_IMAGE_PIXELS = MAX_PIXELS  # a second guard: Pillow refuses far larger images itself


def folder() -> Path:
    return Path(settings.tracker_images_dir)


def path_of(image_id: uuid.UUID) -> Path:
    return folder() / image_id.hex


def url_of(image_id: uuid.UUID) -> str:
    return f"/api/images/{image_id.hex}"


def clean(data: bytes) -> tuple[bytes, str, int, int]:
    """The image re-encoded from its pixels, its type, width and height; `Invalid` for anything
    that is not a PNG, JPEG, GIF or WebP within the limits. Runs in a worker thread."""
    try:
        image = Image.open(io.BytesIO(data), formats=list(FORMATS))
        width, height = image.size
        count = getattr(image, "n_frames", 1)
        if width * height > MAX_PIXELS or width * height * count > MAX_TOTAL_PIXELS:
            raise Invalid(TOO_MANY_PIXELS)
        fmt, icc, loop = image.format, image.info.get("icc_profile"), image.info.get("loop")
        frames, durations = [], []
        if count == 1:
            frames.append(ImageOps.exif_transpose(image))  # upright, as the camera meant it
        else:
            for frame in ImageSequence.Iterator(image):
                frame.load()
                durations.append(frame.info.get("duration"))
                frames.append(frame.copy())
        for frame in frames:
            # Detached copies with nothing but pixels: the writers read metadata from `info`.
            frame.info = {k: v for k, v in frame.info.items() if k == "transparency"}
        if fmt == "JPEG" and frames[0].mode not in ("RGB", "L", "CMYK"):
            frames[0] = frames[0].convert("RGB")
        save: dict = {"format": fmt, "icc_profile": icc}
        if fmt in ("JPEG", "WEBP"):
            save["quality"] = 90
        if count > 1:
            save.update(save_all=True, append_images=frames[1:], loop=loop or 0)
            if None not in durations:
                save["duration"] = durations
        out = io.BytesIO()
        frames[0].save(out, **{k: v for k, v in save.items() if v is not None})
    except Invalid:
        raise
    except Image.DecompressionBombError as exc:
        raise Invalid(TOO_MANY_PIXELS) from exc
    except Exception as exc:  # any decoder error: not an image we accept
        raise Invalid(ONLY) from exc
    width, height = frames[0].size
    return out.getvalue(), FORMATS[fmt], width, height


async def _add(
    db: AsyncSession, principal: Principal, kind: str, owner_id: int, data: bytes
) -> ImageRow:
    if len(data) > MAX_BYTES:
        raise TooLarge("Images can be at most 10 MB")
    body, content_type, width, height = await asyncio.to_thread(clean, data)
    row = ImageRow(
        id=uuid.uuid4(),
        task_id=owner_id if kind == "task" else None,
        idea_id=owner_id if kind == "idea" else None,
        uploaded_by=principal.user_id,
        content_type=content_type,
        size=len(body),
        width=width,
        height=height,
    )
    folder().mkdir(parents=True, exist_ok=True)
    path_of(row.id).write_bytes(body)
    try:
        db.add(row)
        events.record(db, kind, owner_id, "image_added", principal, {"image": row.id.hex})
        await db.commit()
    except BaseException:
        path_of(row.id).unlink(missing_ok=True)
        raise
    return row


async def add_to_task(db: AsyncSession, principal: Principal, task_id: int, data: bytes):
    """Anyone who may comment on the task (reviewers attach images to comments)."""
    task = await tasks.get_task(db, principal, task_id, "comment")
    return await _add(db, principal, "task", task.id, data)


async def add_to_idea(db: AsyncSession, principal: Principal, idea_id: int, data: bytes):
    idea = await ideas.get_idea(db, principal, idea_id, "write")
    return await _add(db, principal, "idea", idea.id, data)


async def read(db: AsyncSession, principal: Principal, image_id: uuid.UUID) -> ImageRow:
    """The image, if the person may read its task or idea; one 404 for everything else."""
    row = await db.get(ImageRow, image_id)
    try:
        if row is None:
            raise NotFound
        if row.task_id is not None:
            await tasks.get_task(db, principal, row.task_id)
        elif row.idea_id is not None:
            await ideas.get_idea(db, principal, row.idea_id)
        else:
            raise NotFound
        if not path_of(row.id).is_file():  # e.g. a database restored without the volume
            raise NotFound
    except NotFound as exc:
        raise NotFound("image not found") from exc
    return row


async def list_for(db: AsyncSession, owner: Task | Idea) -> list[ImageRow]:
    """The owner's images, oldest first (the caller has checked access)."""
    column = ImageRow.task_id if isinstance(owner, Task) else ImageRow.idea_id
    stmt = select(ImageRow).where(column == owner.id).order_by(ImageRow.created_at, ImageRow.id)
    return list((await db.scalars(stmt)).all())


async def copy_for_task(db: AsyncSession, idea: Idea, task: Task, text: str) -> str:
    """Give `task` its own copy of each of the idea's images that `text` references, and return the
    text pointing at the copies (TT-071 D11). Other owners' images are left as they are. The caller
    commits."""
    ids = {uuid.UUID(h) for h in URL.findall(text)}
    if not ids:
        return text
    owned = await db.scalars(
        select(ImageRow).where(ImageRow.id.in_(ids), ImageRow.idea_id == idea.id)
    )
    for image in owned:
        copy = ImageRow(
            id=uuid.uuid4(),
            task_id=task.id,
            uploaded_by=image.uploaded_by,
            content_type=image.content_type,
            size=image.size,
            width=image.width,
            height=image.height,
        )
        shutil.copyfile(path_of(image.id), path_of(copy.id))
        db.add(copy)
        text = text.replace(url_of(image.id), url_of(copy.id))
    return text


async def purge(db: AsyncSession) -> None:
    """Delete every image whose task or idea is gone, row and file. Files go first: a failed
    commit only leaves ownerless rows for the next purge."""
    gone = await db.scalars(
        delete(ImageRow)
        .where(ImageRow.task_id.is_(None), ImageRow.idea_id.is_(None))
        .returning(ImageRow.id)
    )
    for image_id in gone.all():
        path_of(image_id).unlink(missing_ok=True)
    await db.commit()
