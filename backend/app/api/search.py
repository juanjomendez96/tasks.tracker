"""The ⌘K search (TT-046). Thin: the rules live in services/search.py."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import search as svc
from app.services.principal import Principal

router = APIRouter(tags=["search"])
DB = Depends(get_session)


@router.get("/search", response_model=schemas.SearchOut)
async def search(
    q: str = "",
    project: str | None = None,
    limit: int = Query(5, ge=1, le=20),
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """Tasks and ideas the caller can see, by key, title or text; `project` ranks its rows first."""
    return await svc.search(db, who, q, project, limit)
