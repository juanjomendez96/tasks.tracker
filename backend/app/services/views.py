"""Saved views: named filter combinations shown as tabs on a board."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, SavedView
from app.services import events, projects
from app.services.common import apply_changes
from app.services.errors import NotFound

STEP = projects.STEP


async def list_views(db: AsyncSession, board_id: int) -> list[SavedView]:
    stmt = select(SavedView).where(SavedView.board_id == board_id).order_by(SavedView.position)
    return list((await db.scalars(stmt)).all())


async def create_view(
    db: AsyncSession, board_id: int, data: schemas.ViewCreate, actor: str = "user"
) -> SavedView:
    if await db.get(Board, board_id) is None:
        raise NotFound(f"board {board_id} not found")
    last = await db.scalar(
        select(func.max(SavedView.position)).where(SavedView.board_id == board_id)
    )
    view = SavedView(board_id=board_id, position=(last or 0) + STEP, **data.model_dump())
    db.add(view)
    await db.flush()
    events.record(db, "view", view.id, "created", actor)
    await db.commit()
    events.publish("view.created", {"id": view.id, "board_id": board_id})
    return view


async def _get_view(db: AsyncSession, view_id: int) -> SavedView:
    view = await db.get(SavedView, view_id)
    if view is None:
        raise NotFound(f"view {view_id} not found")
    return view


async def update_view(
    db: AsyncSession, view_id: int, data: schemas.ViewUpdate, actor: str = "user"
) -> SavedView:
    view = await _get_view(db, view_id)
    apply_changes(view, data.model_dump(exclude_unset=True))
    events.record(db, "view", view.id, "updated", actor)
    await db.commit()
    events.publish("view.updated", {"id": view.id, "board_id": view.board_id})
    return view


async def delete_view(db: AsyncSession, view_id: int, actor: str = "user") -> None:
    view = await _get_view(db, view_id)
    board_id = view.board_id
    await db.delete(view)
    events.record(db, "view", view_id, "deleted", actor)
    await db.commit()
    events.publish("view.deleted", {"id": view_id, "board_id": board_id})
