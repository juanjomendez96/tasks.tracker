"""Images of tasks and ideas (TT-071, ADR-0018, ADR-0019).

An upload is decoded and re-encoded with Pillow, so only pixels (and a small colour profile) are
kept: no EXIF, XMP, comments or bytes after the image. The file is `<id.hex>` in the images
directory; the client's name and type are never used. Reading goes through the owner's own access
check. Nothing here logs content: at most an image id.
"""

import asyncio
import io
import logging
import os
import re
import shutil
import time
import uuid
from collections.abc import AsyncIterable
from pathlib import Path

from PIL import Image, ImageOps, ImageSequence
from sqlalchemy import delete, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Idea, Task
from app.models import Image as ImageRow
from app.services import events, ideas, tasks
from app.services.errors import Invalid, NotFound, TooLarge
from app.services.principal import Principal

log = logging.getLogger(__name__)

MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 40_000_000  # per frame
MAX_TOTAL_PIXELS = 100_000_000  # over every frame of an animation
MAX_FRAMES = 500
MAX_ICC = 256 * 1024  # a larger colour profile is dropped
FORMATS = {"PNG": "image/png", "JPEG": "image/jpeg", "GIF": "image/gif", "WEBP": "image/webp"}
ONLY = "Only PNG, JPEG, GIF or WebP images can be added"
TOO_LARGE = "Images can be at most 10 MB"
TOO_MANY_PIXELS = "This image has too many pixels"
TOO_MANY_FRAMES = f"Animations can have at most {MAX_FRAMES} frames"
URL = re.compile(r"/api/images/([0-9a-f]{32})\b")
STRAY_AFTER = 3600  # seconds before a file without a row counts as left behind

Image.MAX_IMAGE_PIXELS = MAX_PIXELS  # a second guard: Pillow refuses far larger images itself
# At most two images are decoded at once in this process, whatever the thread pool allows.
_decoding = asyncio.Semaphore(2)


def folder() -> Path:
    return Path(settings.tracker_images_dir)


def path_of(image_id: uuid.UUID) -> Path:
    return folder() / image_id.hex


def url_of(image_id: uuid.UUID) -> str:
    return f"/api/images/{image_id.hex}"


def _bare(frame: Image.Image) -> Image.Image:
    """A detached copy of the frame with nothing but pixels: the writers read metadata from `info`
    (a GIF comment survived a plain re-save)."""
    frame.load()
    copy = frame.copy()
    copy.info = {k: v for k, v in frame.info.items() if k == "transparency"}
    return copy


def clean(data: bytes) -> tuple[bytes, str, int, int]:
    """The image re-encoded from its pixels, its type, width and height; `Invalid` for anything
    that is not a PNG, JPEG, GIF or WebP within the limits. Runs in a worker thread.

    Every limit is checked from the header before a pixel is decoded (Pillow counts frames without
    decoding them). An animation is written from a generator, so only the frame being written is
    copied, not all of them."""
    try:
        image = Image.open(io.BytesIO(data), formats=list(FORMATS))
        width, height = image.size
        count = getattr(image, "n_frames", 1)
        if count > MAX_FRAMES:
            raise Invalid(TOO_MANY_FRAMES)
        if width * height > MAX_PIXELS or width * height * count > MAX_TOTAL_PIXELS:
            raise Invalid(TOO_MANY_PIXELS)
        fmt, loop = image.format, image.info.get("loop")
        icc = image.info.get("icc_profile")
        save: dict = {"format": fmt, "icc_profile": icc if icc and len(icc) <= MAX_ICC else None}
        if fmt in ("JPEG", "WEBP"):
            save["quality"] = 90
        if count == 1:
            first = _bare(ImageOps.exif_transpose(image))  # upright, as the camera meant it
            if fmt == "JPEG" and first.mode not in ("RGB", "L", "CMYK"):
                first = first.convert("RGB")
        else:
            durations = []  # WebP's writer takes them only as a list
            for frame in ImageSequence.Iterator(image):
                frame.load()
                durations.append(frame.info.get("duration"))
            frames = ImageSequence.Iterator(image)
            first = _bare(next(frames))
            save.update(save_all=True, append_images=(_bare(f) for f in frames), loop=loop or 0)
            if None not in durations:
                save["duration"] = durations
        out = io.BytesIO()
        first.save(out, **{k: v for k, v in save.items() if v is not None})
    except Invalid:
        raise
    except Image.DecompressionBombError as exc:
        raise Invalid(TOO_MANY_PIXELS) from exc
    except Exception as exc:  # any decoder error: not an image we accept
        raise Invalid(ONLY) from exc
    return out.getvalue(), FORMATS[fmt], first.width, first.height


async def _read(body: AsyncIterable[bytes]) -> bytes:
    """The request body, refused as soon as it passes the limit, whatever Content-Length said."""
    chunks, size = [], 0
    async for chunk in body:
        size += len(chunk)
        if size > MAX_BYTES:
            raise TooLarge(TOO_LARGE)
        chunks.append(chunk)
    return b"".join(chunks)


def _write(image_id: uuid.UUID, body: bytes) -> None:
    """Write to a temporary name, then rename: a file under its real name is always whole."""
    folder().mkdir(parents=True, exist_ok=True)
    part = folder() / f"{image_id.hex}.part"
    part.write_bytes(body)
    os.replace(part, path_of(image_id))


def _copy(source: uuid.UUID, target: uuid.UUID) -> None:
    part = folder() / f"{target.hex}.part"
    shutil.copyfile(path_of(source), part)
    os.replace(part, path_of(target))


def _unlink(ids: list[uuid.UUID]) -> None:
    for image_id in ids:
        try:
            path_of(image_id).unlink(missing_ok=True)
        except OSError:
            log.warning("image file %s could not be removed; the sweep retries", image_id.hex)


async def _add(
    db: AsyncSession, principal: Principal, kind: str, owner_id: int, body: AsyncIterable[bytes]
) -> ImageRow:
    data = await _read(body)
    async with _decoding:
        cleaned, content_type, width, height = await asyncio.to_thread(clean, data)
    del data
    row = ImageRow(
        id=uuid.uuid4(),
        task_id=owner_id if kind == "task" else None,
        idea_id=owner_id if kind == "idea" else None,
        uploaded_by=principal.user_id,
        content_type=content_type,
        size=len(cleaned),
        width=width,
        height=height,
    )
    await asyncio.to_thread(_write, row.id, cleaned)
    try:
        db.add(row)
        events.record(db, kind, owner_id, "image_added", principal, {"image": row.id.hex})
        await db.commit()
    except BaseException:
        await asyncio.to_thread(_unlink, [row.id])
        raise
    return row


async def add_to_task(
    db: AsyncSession, principal: Principal, task_id: int, body: AsyncIterable[bytes]
) -> ImageRow:
    """Anyone who may comment on the task (reviewers attach images to comments). The body is read
    only after that check."""
    task = await tasks.get_task(db, principal, task_id, "comment")
    return await _add(db, principal, "task", task.id, body)


async def add_to_idea(
    db: AsyncSession, principal: Principal, idea_id: int, body: AsyncIterable[bytes]
) -> ImageRow:
    idea = await ideas.get_idea(db, principal, idea_id, "write")
    return await _add(db, principal, "idea", idea.id, body)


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
    text pointing at the copies (TT-071 D11). Other owners' images, and any whose file is missing,
    are left as they are. The caller commits; copies of a failed commit are swept later."""
    ids = {uuid.UUID(h) for h in URL.findall(text)}
    if not ids:
        return text
    owned = await db.scalars(
        select(ImageRow).where(ImageRow.id.in_(ids), ImageRow.idea_id == idea.id)
    )
    for image in owned.all():
        copy = ImageRow(
            id=uuid.uuid4(),
            task_id=task.id,
            uploaded_by=image.uploaded_by,
            content_type=image.content_type,
            size=image.size,
            width=image.width,
            height=image.height,
        )
        try:
            await asyncio.to_thread(_copy, image.id, copy.id)
        except OSError:
            log.warning("image %s not copied to a promoted task: its file is missing", image.id.hex)
            continue
        db.add(copy)
        text = text.replace(url_of(image.id), url_of(copy.id))
    return text


async def purge(db: AsyncSession) -> None:
    """Delete every image whose task or idea is gone, row and file. Called after a delete has
    committed, so it never raises: what it cannot do now, the scheduler's next tick does. Files go
    first: a failed commit only leaves ownerless rows for the next purge."""
    try:
        gone = await db.scalars(
            delete(ImageRow)
            .where(ImageRow.task_id.is_(None), ImageRow.idea_id.is_(None))
            .returning(ImageRow.id)
        )
        await asyncio.to_thread(_unlink, list(gone.all()))
        await db.commit()
    except SQLAlchemyError:  # file errors are handled in _unlink
        log.warning("image purge failed; the scheduler retries")
        await db.rollback()


def _stray(cutoff: float) -> list[Path]:
    if not folder().is_dir():
        return []
    return [p for p in folder().iterdir() if p.is_file() and p.stat().st_mtime < cutoff]


async def sweep(db: AsyncSession) -> None:
    """Delete files older than an hour that have no row: an upload or a promotion that crashed
    between writing the file and committing its row, or a `.part` left by a failed write."""
    old = await asyncio.to_thread(_stray, time.time() - STRAY_AFTER)
    named = {}
    for p in old:
        try:
            named[p] = uuid.UUID(hex=p.name)
        except ValueError:
            named[p] = None  # not an image name (a `.part` file): never served
    ids = [i for i in named.values() if i is not None]
    known = set((await db.scalars(select(ImageRow.id).where(ImageRow.id.in_(ids)))).all())
    await db.rollback()

    def remove() -> None:
        for p, image_id in named.items():
            if image_id not in known:
                try:
                    p.unlink(missing_ok=True)
                except OSError:
                    log.warning("stray image file %s could not be removed", p.name)

    await asyncio.to_thread(remove)
