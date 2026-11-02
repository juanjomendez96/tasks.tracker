from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.db import get_session
from app.services import boards as board_svc
from app.services import projects as svc

router = APIRouter(tags=["projects"])
DB = Depends(get_session)


@router.get("/projects", response_model=list[schemas.ProjectOut])
async def list_projects(archived: bool = False, db: AsyncSession = DB):
    return await svc.list_projects(db, include_archived=archived)


@router.post("/projects", response_model=schemas.ProjectOut, status_code=201)
async def create_project(data: schemas.ProjectCreate, db: AsyncSession = DB):
    return await svc.create_project(db, data)


@router.get("/projects/{ref}", response_model=schemas.ProjectOut)
async def get_project(ref: str, db: AsyncSession = DB):
    return await svc.get_project(db, ref)


@router.patch("/projects/{project_id}", response_model=schemas.ProjectOut)
async def update_project(project_id: int, data: schemas.ProjectUpdate, db: AsyncSession = DB):
    return await svc.update_project(db, project_id, data)


@router.delete("/projects/{project_id}", status_code=204)
async def delete_project(project_id: int, db: AsyncSession = DB):
    await svc.delete_project(db, project_id)
    return Response(status_code=204)


@router.get("/projects/{ref}/boards", response_model=list[schemas.BoardOut])
async def list_boards(ref: str, db: AsyncSession = DB):
    project = await svc.get_project(db, ref)
    return await board_svc.list_boards(db, project.id)


@router.post("/projects/{project_id}/boards", response_model=schemas.BoardOut, status_code=201)
async def create_board(project_id: int, data: schemas.BoardCreate, db: AsyncSession = DB):
    return await board_svc.create_board(db, project_id, data)


@router.put("/projects/{project_id}/boards/order", response_model=list[schemas.BoardOut])
async def reorder_boards(project_id: int, data: schemas.OrderIn, db: AsyncSession = DB):
    return await board_svc.reorder_boards(db, project_id, data.ids)


@router.get("/projects/{ref}/boards/{board}", response_model=schemas.BoardViewOut)
async def get_board_view(ref: str, board: str, db: AsyncSession = DB):
    return await board_svc.board_view(db, ref, board)
