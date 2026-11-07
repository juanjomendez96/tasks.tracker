"""The signed-in person's own things: preferences (TT-040), personal project (TT-041).
Thin: the rules live in the services."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import home, my_work, notifications, projects
from app.services import preferences as svc
from app.services.principal import Principal

router = APIRouter(prefix="/me", tags=["me"])
DB = Depends(get_session)


@router.get("/preferences", response_model=schemas.PreferencesOut)
async def get_preferences(db: AsyncSession = DB, who: Principal = WHO):
    return await svc.get_preferences(db, who)


@router.patch("/preferences", response_model=schemas.PreferencesOut)
async def update_preferences(
    data: schemas.PreferencesIn, db: AsyncSession = DB, who: Principal = WHO
):
    return await svc.update_preferences(db, who, data.model_dump(exclude_unset=True))


@router.get("/personal", response_model=schemas.ProjectOut)
async def personal_project(db: AsyncSession = DB, who: Principal = WHO):
    """The caller's personal project, made on first use (only they can see it)."""
    return await projects.get_project(db, who, projects.PERSONAL)


@router.get("/tasks", response_model=schemas.MyWorkOut)
async def my_tasks(
    status: my_work.Status = "open",
    project: str | None = None,
    due: my_work.Due | None = None,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """My work: tasks assigned to me where I can see them, and my personal tasks."""
    return await my_work.list_my_tasks(db, who, status, project, due)


@router.get("/home", response_model=schemas.HomeOut)
async def my_home(tz: str = "UTC", db: AsyncSession = DB, who: Principal = WHO):
    """Home (TT-064): highlights of my open tasks, my projects, recent changes and mentions."""
    return await home.home(db, who, tz)


@router.get("/notifications", response_model=schemas.NotificationsOut)
async def my_notifications(
    limit: int = Query(20, ge=1, le=100),
    before: int | None = None,
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """My notifications (TT-059), newest first; `before` is an id, for the next page."""
    return await notifications.list_mine(db, who, limit, before)


@router.post("/notifications/read", response_model=schemas.UnreadOut)
async def read_notifications(
    data: schemas.NotificationsRead, db: AsyncSession = DB, who: Principal = WHO
):
    return {"unread": await notifications.mark_read(db, who, data.ids, data.all)}
