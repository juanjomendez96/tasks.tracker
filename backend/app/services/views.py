"""Saved views: named filter combinations shown as tabs on a board."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import SavedView
from app.services import boards, events, projects
from app.services.common import apply_changes
from app.services.errors import NotFound
from app.services.principal import Principal

STEP = projects.STEP


async def list_views(db: AsyncSession, principal: Principal, board_id: int) -> list[SavedView]:
    await boards.get_board(db, principal, board_id)
    stmt = select(SavedView).where(SavedView.board_id == board_id).order_by(SavedView.position)
    return list((await db.scalars(stmt)).all())


async def create_view(
    db: AsyncSession, principal: Principal, board_id: int, data: schemas.ViewCreate
) -> SavedView:
    board = await boards.get_board(db, principal, board_id, "write")
    last = await db.scalar(
        select(func.max(SavedView.position)).where(SavedView.board_id == board_id)
    )
    view = SavedView(board_id=board_id, position=(last or 0) + STEP, **data.model_dump())
    db.add(view)
    await db.flush()
    events.record(db, "view", view.id, "created", principal)
    await db.commit()
    events.publish("view.created", {"id": view.id, "board_id": board_id}, board.project_id)
    return view


async def _get_view(db: AsyncSession, principal: Principal, view_id: int) -> tuple[SavedView, int]:
    """The view and its project id, if the person may change views on its board."""
    view = await db.get(SavedView, view_id)
    if view is None:
        raise NotFound(f"view {view_id} not found")
    try:
        board = await boards.get_board(db, principal, view.board_id, "write")
    except NotFound:
        raise NotFound(f"view {view_id} not found") from None
    return view, board.project_id


async def update_view(
    db: AsyncSession, principal: Principal, view_id: int, data: schemas.ViewUpdate
) -> SavedView:
    view, project_id = await _get_view(db, principal, view_id)
    apply_changes(view, data.model_dump(exclude_unset=True))
    events.record(db, "view", view.id, "updated", principal)
    await db.commit()
    events.publish("view.updated", {"id": view.id, "board_id": view.board_id}, project_id)
    return view


async def delete_view(db: AsyncSession, principal: Principal, view_id: int) -> None:
    view, project_id = await _get_view(db, principal, view_id)
    board_id = view.board_id
    await db.delete(view)
    events.record(db, "view", view_id, "deleted", principal, {"project_id": project_id})
    await db.commit()
    events.publish("view.deleted", {"id": view_id, "board_id": board_id}, project_id)
