from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import canvas as svc
from app.services.principal import Principal

router = APIRouter(tags=["canvas"])
DB = Depends(get_session)


@router.get("/projects/{ref}/canvas", response_model=schemas.CanvasOut)
async def get_canvas(ref: str, db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_canvas(db, who, ref)


@router.post("/projects/{ref}/notes", response_model=schemas.NoteOut, status_code=201)
async def create_note(
    ref: str, data: schemas.NoteCreate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.create_note(db, who, ref, data)


@router.patch("/notes/{note_id}", response_model=schemas.NoteOut)
async def update_note(
    note_id: int, data: schemas.NotePatch, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_note(db, who, note_id, data)


@router.delete("/notes/{note_id}", status_code=204)
async def delete_note(note_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.delete_note(db, who, note_id)
    return Response(status_code=204)
