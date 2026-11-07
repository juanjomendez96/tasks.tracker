from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import boards as svc
from app.services import column_rules
from app.services import memberships as member_svc
from app.services import views as view_svc
from app.services.principal import Principal

router = APIRouter(tags=["boards"])
DB = Depends(get_session)


@router.get("/boards", response_model=list[schemas.BoardOut])
async def list_all_boards(db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_all_boards(db, who)


@router.get("/boards/{board_id}/assignees", response_model=list[schemas.CandidateOut])
async def board_assignees(board_id: int, db: AsyncSession = DB, who: Principal = WHO):
    """Who may be assigned on this board: its editors and admins (TT-041)."""
    return await svc.assignees(db, who, board_id)


@router.patch("/boards/{board_id}", response_model=schemas.BoardOut)
async def update_board(
    board_id: int, data: schemas.BoardUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_board(db, who, board_id, data)


@router.put("/boards/{board_id}/rules", response_model=schemas.BoardOut)
async def set_rules(
    board_id: int, data: schemas.BoardRulesIn, db: AsyncSession = DB, who: Principal = WHO
):
    """Replace the board's column rules (project admins, TT-056). People only: not in MCP (D4)."""
    return await column_rules.set_rules(db, who, board_id, data.rules)


@router.delete("/boards/{board_id}", status_code=204)
async def delete_board(
    board_id: int,
    move_to: int | None = None,
    delete_tasks: bool = False,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """Refused while the board has tasks, unless they move (`move_to`) or go (`delete_tasks`)."""
    await svc.delete_board(db, who, board_id, move_to, delete_tasks)
    return Response(status_code=204)


@router.post("/boards/{board_id}/columns", response_model=schemas.ColumnOut, status_code=201)
async def add_column(
    board_id: int, data: schemas.ColumnCreate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.add_column(db, who, board_id, data)


@router.put("/boards/{board_id}/columns/order", response_model=list[schemas.ColumnOut])
async def reorder_columns(
    board_id: int, data: schemas.OrderIn, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.reorder_columns(db, who, board_id, data.ids)


@router.patch("/columns/{column_id}", response_model=schemas.ColumnOut)
async def update_column(
    column_id: int, data: schemas.ColumnUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_column(db, who, column_id, data)


@router.delete("/columns/{column_id}", status_code=204)
async def delete_column(
    column_id: int, move_to: int | None = None, db: AsyncSession = DB, who: Principal = WHO
):
    await svc.delete_column(db, who, column_id, move_to)
    return Response(status_code=204)


@router.get("/boards/{board_id}/views", response_model=list[schemas.ViewOut])
async def list_views(board_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await view_svc.list_views(db, who, board_id)


@router.post("/boards/{board_id}/views", response_model=schemas.ViewOut, status_code=201)
async def create_view(
    board_id: int, data: schemas.ViewCreate, db: AsyncSession = DB, who: Principal = WHO
):
    return await view_svc.create_view(db, who, board_id, data)


@router.patch("/views/{view_id}", response_model=schemas.ViewOut)
async def update_view(
    view_id: int, data: schemas.ViewUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await view_svc.update_view(db, who, view_id, data)


@router.delete("/views/{view_id}", status_code=204)
async def delete_view(view_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await view_svc.delete_view(db, who, view_id)
    return Response(status_code=204)


@router.put("/boards/{board_id}/members/{user_id}", status_code=204)
async def set_board_member(
    board_id: int,
    user_id: int,
    data: schemas.BoardMemberSet,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """Give a project member a role of their own on this board (editor, reviewer or auditor)."""
    await member_svc.set_board_member(db, who, board_id, user_id, data.role)
    return Response(status_code=204)


@router.delete("/boards/{board_id}/members/{user_id}", status_code=204)
async def remove_board_member(
    board_id: int, user_id: int, db: AsyncSession = DB, who: Principal = WHO
):
    await member_svc.remove_board_member(db, who, board_id, user_id)
    return Response(status_code=204)
