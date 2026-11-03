from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import canvas as svc
from app.services import comments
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


@router.post("/projects/{ref}/note-groups", response_model=schemas.NoteGroupOut, status_code=201)
async def create_group(
    ref: str, data: schemas.NoteGroupCreate, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.create_group(db, who, ref, data)


@router.patch("/note-groups/{group_id}", response_model=schemas.NoteGroupOut)
async def update_group(
    group_id: int, data: schemas.NoteGroupPatch, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_group(db, who, group_id, data)


@router.delete("/note-groups/{group_id}", status_code=204)
async def delete_group(group_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.delete_group(db, who, group_id)
    return Response(status_code=204)


@router.post("/notes/{note_id}/to-idea", response_model=schemas.IdeaOut, status_code=201)
async def note_to_idea(
    note_id: int, data: schemas.ConvertIdeaIn, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.to_idea(db, who, note_id, data)


@router.post("/notes/{note_id}/to-task", response_model=schemas.TaskOut, status_code=201)
async def note_to_task(
    note_id: int, data: schemas.ConvertTaskIn, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.to_task(db, who, note_id, data)


@router.get("/notes/{note_id}/comments", response_model=list[schemas.CommentOut])
async def list_note_comments(note_id: int, db: AsyncSession = DB, who: Principal = WHO):
    return await comments.list_note_comments(db, who, note_id)


@router.post("/notes/{note_id}/comments", response_model=schemas.CommentOut, status_code=201)
async def add_note_comment(
    note_id: int, data: schemas.CommentCreate, db: AsyncSession = DB, who: Principal = WHO
):
    return await comments.add_note_comment(db, who, note_id, data)
