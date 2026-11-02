"""Project-wide customisation: custom fields and tag colours."""

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import fields as field_svc
from app.services import tags as tag_svc
from app.services.principal import Principal

router = APIRouter(tags=["customise"])
DB = Depends(get_session)


@router.get("/projects/{project_id}/fields", response_model=list[schemas.FieldOut])
async def list_fields(project_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await field_svc.list_fields(db, who, project_id)


@router.post("/projects/{project_id}/fields", response_model=schemas.FieldOut, status_code=201)
async def create_field(
    project_id: int, data: schemas.FieldCreate, db: AsyncSession = DB, who: Principal = WHO
):
    return await field_svc.create_field(db, who, project_id, data)


@router.patch("/fields/{field_id}", response_model=schemas.FieldOut)
async def update_field(
    field_id: int, data: schemas.FieldUpdate, db: AsyncSession = DB, who: Principal = WHO
):
    return await field_svc.update_field(db, who, field_id, data)


@router.delete("/fields/{field_id}", status_code=204)
async def delete_field(field_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await field_svc.delete_field(db, who, field_id)
    return Response(status_code=204)


@router.get("/projects/{project_id}/tags", response_model=list[schemas.TagOut])
async def list_tags(project_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await tag_svc.list_tags_for(db, who, project_id)


@router.put("/projects/{project_id}/tags/{name}", response_model=schemas.TagOut)
async def set_tag_color(
    project_id: int,
    name: str,
    data: schemas.TagColorIn,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    return await tag_svc.set_color(db, who, project_id, name, data)


@router.delete("/projects/{project_id}/tags/{name}", status_code=204)
async def clear_tag_color(project_id: int, name: str, db: AsyncSession = DB, who: Principal = WHO):
    await tag_svc.clear_color(db, who, project_id, name)
    return Response(status_code=204)
