"""The audit trail: a project's activity and the security events. Read only."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import activity as svc
from app.services.principal import Principal

router = APIRouter(tags=["activity"])
DB = Depends(get_session)


@router.get("/projects/{project_id}/activity", response_model=list[schemas.ProjectActivityOut])
async def project_activity(
    project_id: int, limit: int = 100, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.list_project_activity(db, who, project_id, limit)


@router.get("/security-events", response_model=list[schemas.SecurityEventOut])
async def security_events(
    limit: int = 100, before_id: int | None = None, db: AsyncSession = DB, who: Principal = WHO
):
    """Sign-ins, lockouts, role and token changes. Application admins and auditors only."""
    return await svc.list_security_events(db, who, limit, before_id)
