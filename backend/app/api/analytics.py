from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.auth import WHO
from app.db import get_session
from app.services import analytics as svc
from app.services import forecast as forecast_svc
from app.services.principal import Principal

router = APIRouter(tags=["analytics"])
DB = Depends(get_session)


@router.get("/projects/{ref}/analytics", response_model=schemas.KpisOut)
async def analytics(
    ref: str,
    period: int = 30,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """All KPIs of a project; project admins only. period: 7, 30, 90, 180 or 365 days."""
    return await svc.kpis(db, who, ref, period=period, board=board, tag=tag, tz=tz)


@router.get("/projects/{ref}/analytics/tasks", response_model=list[schemas.DrillRow])
async def analytics_tasks(
    ref: str,
    kpi: str,
    week: str | None = None,
    column: int | None = None,
    actor: str | None = None,
    group: str | None = None,
    days: int | None = None,
    bucket: str | None = None,
    milestone: int | None = None,
    target: str | None = None,
    period: int = 30,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """The tasks behind one KPI number. week: the Monday of a weekly point; column: for wip;
    actor (claude or user): for created and activity; group (board:<slug>, tag:<name>, tag: for
    no tag, priority:<p>): for done_by; days (7 or 14): for due_soon; bucket (1-7, 8-30, 31+): for
    overdue_age; milestone (id): for milestone; target (open or milestone:<id>): for
    forecast_remaining and forecast_history."""
    return await svc.tasks_for(
        db, who, ref, kpi, period=period, board=board, tag=tag, tz=tz, week=week,
        column=column, actor=actor, group=group, days=days, bucket=bucket, milestone=milestone,
        target=target,
    )  # fmt: skip


@router.get("/projects/{ref}/analytics/forecast", response_model=schemas.ForecastOut)
async def forecast(
    ref: str,
    target: str | None = None,
    by: str | None = None,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """When the open tasks of a target are likely done; project admins only. target: open (the
    default, under the board and tag filters) or milestone:<id>; by: a later date for "how many by"."""
    return await forecast_svc.forecast(
        db, who, ref, target=target, by=by, board=board, tag=tag, tz=tz
    )


@router.get(
    "/projects/{ref}/analytics/forecast/milestones",
    response_model=list[schemas.MilestoneForecastOut],
)
async def milestone_forecasts(
    ref: str,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    db: AsyncSession = DB,
    who: Principal = WHO,
):
    """The 85 % date of every milestone against its target; project admins only."""
    return await forecast_svc.milestone_forecasts(db, who, ref, board=board, tag=tag, tz=tz)
