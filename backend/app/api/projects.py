from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import boards as board_svc
from app.services import memberships as member_svc
from app.services import projects as svc
from app.services.principal import Principal

router = APIRouter(tags=["projects"])
DB = Depends(get_session)


@router.get("/projects", response_model=list[schemas.ProjectOut])
async def list_projects(archived: bool = False, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_projects(db, who, include_archived=archived)


@router.post("/projects", response_model=schemas.ProjectOut, status_code=201)
async def create_project(data: schemas.ProjectCreate, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.create_project(db, who, data)


@router.get("/projects/access", response_model=list[schemas.ProjectAccessOut])
async def access_list(db: AsyncSession = DB, who: Principal = WHO):
    """Every project and its number of project admins; application admins only (TT-026)."""
    return await svc.access_list(db, who)


@router.get("/projects/{ref}", response_model=schemas.ProjectOut)
async def get_project(ref: str, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.get_project(db, who, ref)


@router.patch("/projects/{project_id}", response_model=schemas.ProjectOut)
async def update_project(
    project_id: int, data: schemas.ProjectUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_project(db, who, project_id, data)


@router.delete("/projects/{project_id}", status_code=204)
async def delete_project(project_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.delete_project(db, who, project_id)
    return Response(status_code=204)


@router.get("/projects/{ref}/boards", response_model=list[schemas.BoardOut])
async def list_boards(ref: str, db: AsyncSession = DB, who: Principal = WHO):
    return await board_svc.list_boards(db, who, (await svc.get_project(db, who, ref)).id)


@router.post("/projects/{project_id}/boards", response_model=schemas.BoardOut, status_code=201)
async def create_board(
    project_id: int, data: schemas.BoardCreate, db: AsyncSession = DB, who: Principal = WHO
):
    return await board_svc.create_board(db, who, project_id, data)


@router.put("/projects/{project_id}/boards/order", response_model=list[schemas.BoardOut])
async def reorder_boards(
    project_id: int, data: schemas.OrderIn, db: AsyncSession = DB, who: Principal = WHO
):
    return await board_svc.reorder_boards(db, who, project_id, data.ids)


@router.get("/projects/{ref}/boards/{board}", response_model=schemas.BoardViewOut)
async def get_board_view(ref: str, board: str, db: AsyncSession = DB, who: Principal = WHO):
    return await board_svc.board_view(db, who, ref, board)


@router.get("/projects/{project_id}/members", response_model=list[schemas.MemberOut])
async def list_members(project_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await member_svc.list_members(db, who, project_id)


@router.get("/projects/{project_id}/member-candidates", response_model=list[schemas.CandidateOut])
async def member_candidates(project_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await member_svc.member_candidates(db, who, project_id)


@router.post("/projects/{project_id}/members", response_model=schemas.MemberOut, status_code=201)
async def add_member(
    project_id: int, data: schemas.MemberAdd, db: AsyncSession = DB, who: Principal = WHO
):
    return await member_svc.add_member(db, who, project_id, data)


@router.patch("/projects/{project_id}/members/{user_id}", status_code=204)
async def set_member_role(
    project_id: int,
    user_id: int,
    data: schemas.MemberUpdate,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    await member_svc.set_member_role(db, who, project_id, user_id, data.role)
    return Response(status_code=204)


@router.delete("/projects/{project_id}/members/{user_id}", status_code=204)
async def remove_member(project_id: int, user_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await member_svc.remove_member(db, who, project_id, user_id)
    return Response(status_code=204)
