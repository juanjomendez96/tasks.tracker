from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.db import get_session
from app.services import boards as svc
from app.services import views as view_svc

router = APIRouter(tags=["boards"])
DB = Depends(get_session)


@router.get("/boards", response_model=list[schemas.BoardOut])
async def list_all_boards(db: AsyncSession = DB):
    return await svc.list_all_boards(db)


@router.patch("/boards/{board_id}", response_model=schemas.BoardOut)
async def update_board(board_id: int, data: schemas.BoardUpdate, db: AsyncSession = DB):
    return await svc.update_board(db, board_id, data)


@router.delete("/boards/{board_id}", status_code=204)
async def delete_board(
    board_id: int,
    move_to: int | None = None,
    delete_tasks: bool = False,
    db: AsyncSession = DB,
):
    """Refused while the board has tasks, unless they move (`move_to`) or go (`delete_tasks`)."""
    await svc.delete_board(db, board_id, move_to, delete_tasks)
    return Response(status_code=204)


@router.post("/boards/{board_id}/columns", response_model=schemas.ColumnOut, status_code=201)
async def add_column(board_id: int, data: schemas.ColumnCreate, db: AsyncSession = DB):
    return await svc.add_column(db, board_id, data)


@router.put("/boards/{board_id}/columns/order", response_model=list[schemas.ColumnOut])
async def reorder_columns(board_id: int, data: schemas.OrderIn, db: AsyncSession = DB):
    return await svc.reorder_columns(db, board_id, data.ids)


@router.patch("/columns/{column_id}", response_model=schemas.ColumnOut)
async def update_column(column_id: int, data: schemas.ColumnUpdate, db: AsyncSession = DB):
    return await svc.update_column(db, column_id, data)


@router.delete("/columns/{column_id}", status_code=204)
async def delete_column(column_id: int, move_to: int | None = None, db: AsyncSession = DB):
    await svc.delete_column(db, column_id, move_to)
    return Response(status_code=204)


@router.get("/boards/{board_id}/views", response_model=list[schemas.ViewOut])
async def list_views(board_id: int, db: AsyncSession = DB):
    return await view_svc.list_views(db, board_id)


@router.post("/boards/{board_id}/views", response_model=schemas.ViewOut, status_code=201)
async def create_view(board_id: int, data: schemas.ViewCreate, db: AsyncSession = DB):
    return await view_svc.create_view(db, board_id, data)


@router.patch("/views/{view_id}", response_model=schemas.ViewOut)
async def update_view(view_id: int, data: schemas.ViewUpdate, db: AsyncSession = DB):
    return await view_svc.update_view(db, view_id, data)


@router.delete("/views/{view_id}", status_code=204)
async def delete_view(view_id: int, db: AsyncSession = DB):
    await view_svc.delete_view(db, view_id)
    return Response(status_code=204)
