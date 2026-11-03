"""Personal API tokens. The service allows managing them from a browser session only."""

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import tokens as svc
from app.services.principal import Principal

router = APIRouter(prefix="/tokens", tags=["tokens"])
DB = Depends(get_session)


@router.get("", response_model=list[schemas.TokenOut])
async def list_tokens(db: AsyncSession = DB, who: Principal = WHO):
    return await svc.list_tokens(db, who)


@router.post("", response_model=schemas.TokenCreated, status_code=201)
async def create_token(data: schemas.TokenCreate, db: AsyncSession = DB, who: Principal = WHO):
    row, value = await svc.create_token(db, who, data.name, data.expires_at)
    return {**schemas.TokenOut.model_validate(row).model_dump(), "token": value}


@router.delete("/{token_id}", status_code=204)
async def revoke_token(token_id: int, db: AsyncSession = DB, who: Principal = WHO):
    await svc.revoke_token(db, who, token_id)
    return Response(status_code=204)
