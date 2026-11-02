"""KPIs of a project, read from tasks and the activity log (nothing is written).

Only project admins may ask. Every KPI is built from lists of `Item`s (a task and the moment that
puts it in the KPI), so the numbers and the drill-down lists can never disagree: a count is the
length of its list. Local days and weeks use the time zone the caller sends; weeks start Monday.
"""

from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import ActivityLog, Board, Column, Task
from app.services import boards, clock, permissions, projects
from app.services.errors import Invalid
from app.services.principal import Principal

PERIODS = (7, 30, 90)
DELETED_COLUMN = "deleted column"


@dataclass
class Filters:
    period: int = 30
    board: int | str | None = None
    tag: str | None = None
    tz: str = "UTC"


@dataclass
class ColumnRow:
    id: int
    name: str
    board_id: int
    board_name: str
    board_position: float
    position: float
    is_done: bool
    wip_limit: int | None


@dataclass
class TaskRow:
    id: int
    key: str
    title: str
    created_at: datetime
    tags: list[str]
    due_date: date | None
    column_id: int
    idea_id: int | None


@dataclass
class Move:
    at: datetime
    src: int | None
    dst: int | None


@dataclass
class Item:
    """One row of a KPI: a task and what puts it there (when, and in which column)."""

    task: TaskRow
    at: datetime
    column_id: int | None = None
    actor: str | None = None


@dataclass
class Ctx:
    project_id: int
    filters: Filters
    board_id: int | None
    tz: ZoneInfo
    now: datetime
    today: date
    start: datetime
    weeks: list[date]
    columns: dict[int, ColumnRow]
    tasks: list[TaskRow]  # the tasks the filters let through
    moves: dict[int, list[Move]] = field(default_factory=dict)

    def week_of(self, when: datetime) -> date:
        local = when.astimezone(self.tz).date()
        return local - timedelta(days=local.weekday())

    def in_window(self, when: datetime) -> bool:
        return self.start <= when <= self.now

    def is_done(self, column_id: int | None) -> bool:
        col = self.columns.get(column_id)  # a deleted column is never a done column
        return bool(col and col.is_done)

    def is_open(self, task: TaskRow) -> bool:
        return not self.is_done(task.column_id)

    def column_name(self, column_id: int | None) -> str:
        col = self.columns.get(column_id)
        return col.name if col else DELETED_COLUMN


def percentile(values: list[float], fraction: float) -> float | None:
    """Like Postgres percentile_cont: linear interpolation between the closest ranks."""
    if not values:
        return None
    ordered = sorted(values)
    rank = (len(ordered) - 1) * fraction
    low = int(rank)
    high = min(low + 1, len(ordered) - 1)
    return ordered[low] + (ordered[high] - ordered[low]) * (rank - low)


def _filters(period: int, board, tag: str | None, tz: str) -> Filters:
    if period not in PERIODS:
        raise Invalid(f"period must be one of {', '.join(map(str, PERIODS))}, not {period!r}")
    try:
        ZoneInfo(tz)
    except (KeyError, ValueError, OSError) as exc:
        raise Invalid(f"unknown time zone {tz!r}") from exc
    return Filters(period, board, tag or None, tz)


async def _context(
    db: AsyncSession, principal: Principal, project_ref: int | str, filters: Filters
) -> Ctx:
    """Check the person may see analytics here, then load what every KPI needs."""
    project = await projects.get_project(db, principal, project_ref)
    await permissions.authorize(
        db, principal, project.id, "administer", missing=f"project {project_ref!r} not found"
    )
    board_id = None
    if filters.board is not None:
        board_id = (await boards.get_board_row(db, project.id, filters.board)).id
    tz = ZoneInfo(filters.tz)
    now = clock.now()
    today = now.astimezone(tz).date()
    first_day = today - timedelta(days=filters.period - 1)
    start = datetime.combine(first_day, time.min, tzinfo=tz).astimezone(UTC)
    monday = first_day - timedelta(days=first_day.weekday())
    weeks = [monday + timedelta(weeks=i) for i in range(((today - monday).days // 7) + 1)]

    rows = await db.execute(
        select(Column, Board)
        .join(Board, Column.board_id == Board.id)
        .where(Board.project_id == project.id)
    )
    columns = {
        c.id: ColumnRow(c.id, c.name, b.id, b.name, b.position, c.position, c.is_done, c.wip_limit)
        for c, b in rows.all()
    }
    task_rows = await db.execute(
        select(
            Task.id,
            Task.number,
            Task.title,
            Task.created_at,
            Task.tags,
            Task.due_date,
            Task.column_id,
            Task.idea_id,
        ).where(Task.project_id == project.id)
    )
    tasks = []
    for t in task_rows.all():
        if board_id is not None and columns[t.column_id].board_id != board_id:
            continue
        if filters.tag and filters.tag not in (t.tags or []):
            continue
        tasks.append(
            TaskRow(
                t.id,
                f"{project.key}-{t.number:03d}",
                t.title,
                t.created_at,
                list(t.tags or []),
                t.due_date,
                t.column_id,
                t.idea_id,
            )
        )
    ctx = Ctx(project.id, filters, board_id, tz, now, today, start, weeks, columns, tasks)
    await _load_moves(db, ctx)
    return ctx


async def _load_moves(db: AsyncSession, ctx: Ctx) -> None:
    """The moves of the project's tasks, oldest first (rows of deleted tasks drop out)."""
    rows = await db.execute(
        select(ActivityLog.entity_id, ActivityLog.created_at, ActivityLog.payload)
        .join(Task, Task.id == ActivityLog.entity_id)
        .where(
            Task.project_id == ctx.project_id,
            ActivityLog.entity_type == "task",
            ActivityLog.action == "moved",
        )
        .order_by(ActivityLog.created_at, ActivityLog.id)
    )
    for task_id, when, payload in rows.all():
        ctx.moves.setdefault(task_id, []).append(Move(when, payload.get("from"), payload.get("to")))


def done_entries(ctx: Ctx) -> list[Item]:
    """Every moment a task entered a done column, oldest first per task (REQ-TT-009-17)."""
    entries = []
    for task in ctx.tasks:
        moves = ctx.moves.get(task.id, [])
        created_in = moves[0].src if moves else task.column_id
        if ctx.is_done(created_in):
            entries.append(Item(task, task.created_at, created_in))
        entries += [Item(task, m.at, m.dst) for m in moves if ctx.is_done(m.dst)]
    return entries


def throughput_items(ctx: Ctx) -> list[Item]:
    return [e for e in done_entries(ctx) if ctx.in_window(e.at)]


def created_items(ctx: Ctx) -> list[Item]:
    return [Item(t, t.created_at) for t in ctx.tasks if ctx.in_window(t.created_at)]


def _per_week(ctx: Ctx, items: list[Item]) -> dict[date, int]:
    counts = dict.fromkeys(ctx.weeks, 0)
    for item in items:
        counts[ctx.week_of(item.at)] += 1
    return counts


def _weeks(ctx: Ctx, counts: dict[date, int]) -> list[schemas.WeekCount]:
    return [schemas.WeekCount(week=w.isoformat(), count=counts[w]) for w in ctx.weeks]


def summary(ctx: Ctx) -> schemas.KpisOut:
    done = _per_week(ctx, throughput_items(ctx))
    created = _per_week(ctx, created_items(ctx))
    return schemas.KpisOut(
        project_id=ctx.project_id,
        period=ctx.filters.period,
        board=str(ctx.filters.board) if ctx.filters.board is not None else None,
        tag=ctx.filters.tag,
        tz=ctx.filters.tz,
        window_start=ctx.start,
        window_end=ctx.now,
        throughput=schemas.ThroughputOut(total=sum(done.values()), weeks=_weeks(ctx, done)),
        created_vs_completed=schemas.CreatedCompletedOut(
            weeks=[
                schemas.CreatedCompletedWeek(
                    week=w.isoformat(),
                    created=created[w],
                    completed=done[w],
                    net=created[w] - done[w],
                )
                for w in ctx.weeks
            ]
        ),
    )


async def kpis(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    *,
    period: int = 30,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
) -> schemas.KpisOut:
    filters = _filters(period, board, tag, tz)
    return summary(await _context(db, principal, project_ref, filters))
