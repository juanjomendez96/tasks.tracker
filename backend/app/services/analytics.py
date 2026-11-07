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
from app.models import (
    ActivityLog,
    Board,
    Column,
    Idea,
    IdeaStatus,
    Milestone,
    Project,
    Task,
    TaskLink,
)
from app.services import boards, clock, permissions, projects
from app.services.errors import Forbidden, Invalid, NotFound
from app.services.principal import Principal

PERIODS = (7, 30, 90, 180, 365)
LIST_LIMIT = 10
DRILL_KPIS = (
    "throughput", "created", "lead_time", "cycle_time", "wip", "blocked", "overdue",
    "oldest_open", "activity", "ideas", "done_by", "lead_week", "on_time", "late", "planned",
    "due_soon", "overdue_age", "no_due", "milestone", "time_in_column", "waiting_now",
    "reviewed", "sent_back", "age", "blocked_time", "blocked_week", "top_blockers",
    "in_progress", "parents", "subtasks_done", "ready_to_close",
    "forecast_remaining", "forecast_history",
)  # fmt: skip
TOP_BLOCKERS_SHOWN = 20
AT_RISK_DAYS = 7
SOON_DAYS = (7, 14)
OVERDUE_BUCKETS = (("1-7", 1, 7), ("8-30", 8, 30), ("31+", 31, None))
PRIORITIES = ("low", "medium", "high", "urgent")
NO_TAG = "No tag"
DELETED_COLUMN = "deleted column"
AGE_BUCKETS = (("0-7", 0, 7), ("8-30", 8, 30), ("31-90", 31, 90), ("90+", 91, None))
DAILY_UP_TO = 90  # longer periods get one cumulative-flow point per week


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
    board_slug: str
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
    priority: str = "medium"
    start_date: date | None = None
    milestone_id: int | None = None
    parent_id: int | None = None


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
    started_at: datetime | None = None  # cycle time: when the work left the first column
    days: float | None = (
        None  # days late / overdue, actual minus planned, days in a column, tasks blocked
    )
    from_column: int | None = None  # sent back: the column it left (TT-018)
    blocked_days: float | None = None  # days blocked, or the longest current block (TT-019)
    blocks: int | None = None  # top blockers: how many open tasks it blocks (TT-019)
    blocked_seconds: float = 0.0  # unrounded, so a short block still counts as blocked (TT-019)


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
    everything: list[TaskRow]  # every task of the project
    moves: dict[int, list[Move]] = field(default_factory=dict)
    activity: list[Item] = field(default_factory=list)  # task activity in the period
    created_by: dict[int, Item] = field(default_factory=dict)  # task id -> its `created` row

    def week_of(self, when: datetime) -> date:
        local = when.astimezone(self.tz).date()
        return local - timedelta(days=local.weekday())

    def local_midnight(self, day: date) -> datetime:
        return datetime.combine(day, time.min, tzinfo=self.tz).astimezone(UTC)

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


async def admin_or_404(
    db: AsyncSession, principal: Principal, project_id: int, project_ref: int | str
) -> None:
    """Analytics exists only for project admins: anyone else gets the outsider's 404 (TT-036).

    Only Analytics (KPIs, people, forecasts, export, reports) answers this way; elsewhere a role that
    is too low still gets 403 from `permissions.authorize`."""
    missing = f"project {project_ref!r} not found"
    try:
        await permissions.authorize(db, principal, project_id, "administer", missing=missing)
    except Forbidden as exc:
        raise NotFound(missing) from exc


async def _context(
    db: AsyncSession, principal: Principal, project_ref: int | str, filters: Filters
) -> Ctx:
    """Check the person may see analytics here, then load what every KPI needs."""
    project = await projects.get_project(db, principal, project_ref)
    await admin_or_404(db, principal, project.id, project_ref)
    board_id = None
    if filters.board is not None:
        board_id = (await boards.get_board_row(db, project.id, filters.board)).id
    return await load(db, project, filters, board_id)


def window(filters: Filters) -> tuple[ZoneInfo, datetime, date, datetime]:
    """The time zone, now, today there, and the start of the period's first local day."""
    tz = ZoneInfo(filters.tz)
    now = clock.now()
    today = now.astimezone(tz).date()
    first_day = today - timedelta(days=filters.period - 1)
    return tz, now, today, datetime.combine(first_day, time.min, tzinfo=tz).astimezone(UTC)


async def load(
    db: AsyncSession,
    project: Project,
    filters: Filters,
    board_id: int | None = None,
    only: set[int] | None = None,
) -> Ctx:
    """Everything the KPIs need, without any access check: callers decide who may see it.

    `_context` lets project admins in (TT-036); Home (TT-065) passes `only`, the caller's own tasks."""
    tz, now, today, start = window(filters)
    first_day = today - timedelta(days=filters.period - 1)
    monday = first_day - timedelta(days=first_day.weekday())
    weeks = [monday + timedelta(weeks=i) for i in range(((today - monday).days // 7) + 1)]

    rows = await db.execute(
        select(Column, Board)
        .join(Board, Column.board_id == Board.id)
        .where(Board.project_id == project.id)
    )
    columns = {
        c.id: ColumnRow(
            c.id, c.name, b.id, b.name, b.slug, b.position, c.position, c.is_done, c.wip_limit
        )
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
            Task.priority,
            Task.start_date,
            Task.milestone_id,
            Task.parent_id,
        ).where(Task.project_id == project.id)
    )
    everything = [
        TaskRow(
            t.id,
            f"{project.key}-{t.number:03d}",
            t.title,
            t.created_at,
            list(t.tags or []),
            t.due_date,
            t.column_id,
            t.idea_id,
            t.priority,
            t.start_date,
            t.milestone_id,
            t.parent_id,
        )
        for t in task_rows.all()
    ]
    tasks = [
        t
        for t in everything
        if (board_id is None or columns[t.column_id].board_id == board_id)
        and (not filters.tag or filters.tag in t.tags)
        and (only is None or t.id in only)
    ]
    ctx = Ctx(
        project.id, filters, board_id, tz, now, today, start, weeks, columns, tasks, everything
    )
    await _load_moves(db, ctx)
    await _load_activity(db, ctx)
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


async def _load_activity(db: AsyncSession, ctx: Ctx) -> None:
    """Task activity rows in the period, and the `created` row of every task."""
    by_id = {t.id: t for t in ctx.tasks}
    rows = await db.execute(
        select(
            ActivityLog.entity_id,
            ActivityLog.action,
            ActivityLog.actor,
            ActivityLog.created_at,
            ActivityLog.payload,
        )
        .join(Task, Task.id == ActivityLog.entity_id)
        .where(
            Task.project_id == ctx.project_id,
            ActivityLog.entity_type == "task",
            (ActivityLog.created_at >= ctx.start) | (ActivityLog.action == "created"),
        )
        .order_by(ActivityLog.created_at, ActivityLog.id)
    )
    for task_id, action, actor, when, payload in rows.all():
        task = by_id.get(task_id)
        if task is None:
            continue
        # a move shows the column it went to, so a deleted one reads "deleted column"
        column = payload.get("to") if action == "moved" else task.column_id
        item = Item(task, when, column, actor)
        if action == "created":
            ctx.created_by[task_id] = item
        if ctx.in_window(when):
            ctx.activity.append(item)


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


def first_done_entries(ctx: Ctx) -> list[Item]:
    """The earliest done entry of each task that has one (it may fall outside the period)."""
    first: dict[int, Item] = {}
    for entry in done_entries(ctx):
        if entry.task.id not in first or entry.at < first[entry.task.id].at:
            first[entry.task.id] = entry
    return list(first.values())


def lead_items(ctx: Ctx) -> list[Item]:
    """Tasks whose first done entry is in the period; `at` is that entry."""
    return [e for e in first_done_entries(ctx) if ctx.in_window(e.at)]


def cycle_items(ctx: Ctx) -> list[Item]:
    """Of those, the ones that left the first column of their board no later than they finished."""
    first_column = {}
    for col in sorted(ctx.columns.values(), key=lambda c: c.position):
        first_column.setdefault(col.board_id, col.id)
    sample = []
    for entry in lead_items(ctx):
        start = first_column[ctx.columns[entry.task.column_id].board_id]
        left = next((m.at for m in ctx.moves.get(entry.task.id, []) if m.src == start), None)
        if left is not None and left <= entry.at:
            sample.append(Item(entry.task, entry.at, entry.column_id, started_at=left))
    return sample


def _days(seconds: float | None) -> float | None:
    return None if seconds is None else round(seconds / 86400, 1)


def _duration(items: list[Item], since) -> schemas.DurationOut:
    seconds = [(i.at - since(i)).total_seconds() for i in items]
    return schemas.DurationOut(
        median_days=_days(percentile(seconds, 0.5)),
        p85_days=_days(percentile(seconds, 0.85)),
        count=len(items),
    )


def open_tasks(ctx: Ctx) -> list[TaskRow]:
    return [t for t in ctx.tasks if ctx.is_open(t)]


def wip_columns(ctx: Ctx) -> list[schemas.WipColumn]:
    counts: dict[int, int] = {}
    for task in open_tasks(ctx):
        counts[task.column_id] = counts.get(task.column_id, 0) + 1
    shown = [
        c
        for c in ctx.columns.values()
        if not c.is_done and (ctx.board_id is None or c.board_id == ctx.board_id)
    ]
    shown.sort(key=lambda c: (c.board_position, c.board_id, c.position))
    return [
        schemas.WipColumn(
            column_id=c.id,
            name=c.name,
            board_id=c.board_id,
            board_name=c.board_name,
            count=counts.get(c.id, 0),
            wip_limit=c.wip_limit,
            over_limit=c.wip_limit is not None and counts.get(c.id, 0) > c.wip_limit,
        )
        for c in shown
    ]


def _wip(ctx: Ctx) -> schemas.WipOut:
    columns = wip_columns(ctx)
    return schemas.WipOut(
        total=sum(c.count for c in columns),
        over_limit_count=sum(c.over_limit for c in columns),
        columns=columns,
    )


async def blocked_tasks(db: AsyncSession, ctx: Ctx) -> list[TaskRow]:
    """Open tasks that an open task blocks, once each, oldest first."""
    by_id = {t.id: t for t in ctx.tasks}
    rows = await db.execute(
        select(TaskLink.source_id, TaskLink.target_id)
        .join(Task, Task.id == TaskLink.target_id)
        .where(Task.project_id == ctx.project_id, TaskLink.type == "blocks")
    )
    open_here = {t.id for t in open_tasks(ctx)}
    open_anywhere = await _open_ids(db, ctx)
    blocked = {t for source, t in rows.all() if source in open_anywhere and t in open_here}
    return sorted((by_id[i] for i in blocked), key=lambda t: t.created_at)


async def _open_ids(db: AsyncSession, ctx: Ctx) -> set[int]:
    """Open tasks of the whole project (a blocker may sit on another board or lack the tag)."""
    rows = await db.execute(
        select(Task.id, Task.column_id).where(Task.project_id == ctx.project_id)
    )
    return {task_id for task_id, column_id in rows.all() if not ctx.is_done(column_id)}


def first_columns(ctx: Ctx) -> set[int]:
    """The first column (lowest position) of each board."""
    first: dict[int, ColumnRow] = {}
    for col in ctx.columns.values():
        if col.board_id not in first or col.position < first[col.board_id].position:
            first[col.board_id] = col
    return {c.id for c in first.values()}


def in_progress_tasks(ctx: Ctx) -> list[TaskRow]:
    """Open tasks outside their board's first column (and outside done columns) (TT-020 P3)."""
    first = first_columns(ctx)
    return [t for t in open_tasks(ctx) if t.column_id not in first]


def overdue_tasks(ctx: Ctx) -> list[TaskRow]:
    late = [t for t in open_tasks(ctx) if t.due_date and t.due_date < ctx.today]
    return sorted(late, key=lambda t: (t.due_date, t.created_at))


def oldest_open_tasks(ctx: Ctx) -> list[TaskRow]:
    return sorted(open_tasks(ctx), key=lambda t: t.created_at)


def _age(ctx: Ctx, task: TaskRow) -> float:
    return _days((ctx.now - task.created_at).total_seconds())


def _share(claude: int, user: int) -> float | None:
    return round(100 * claude / (claude + user), 1) if claude + user else None


def _by_actor(ctx: Ctx, items: list[Item]) -> dict[date | None, dict[str, int]]:
    """Counts of items per week and actor; the None key holds the totals."""
    out: dict[date | None, dict[str, int]] = {
        w: {"claude": 0, "user": 0} for w in [*ctx.weeks, None]
    }
    for item in items:
        for key in (ctx.week_of(item.at), None):
            out[key][item.actor] += 1
    return out


def claude_share(ctx: Ctx) -> schemas.ClaudeShareOut:
    created = _by_actor(ctx, claude_created_items(ctx))
    activity = _by_actor(ctx, ctx.activity)

    def row(key):
        c, a = created[key], activity[key]
        return {
            "created_claude": c["claude"],
            "created_user": c["user"],
            "created_share": _share(c["claude"], c["user"]),
            "activity_claude": a["claude"],
            "activity_user": a["user"],
            "activity_share": _share(a["claude"], a["user"]),
        }

    return schemas.ClaudeShareOut(
        weeks=[schemas.ClaudeShareWeek(week=w.isoformat(), **row(w)) for w in ctx.weeks],
        totals=schemas.ClaudeShareTotals(**row(None)),
    )


def claude_created_items(ctx: Ctx) -> list[Item]:
    """The `created` rows (with their actor) of tasks created in the period."""
    return [i for i in ctx.created_by.values() if ctx.in_window(i.at)]


async def _ideas(db: AsyncSession, ctx: Ctx) -> list[tuple[int, str]]:
    stmt = select(Idea.id, Idea.status).where(Idea.project_id == ctx.project_id)
    if ctx.filters.tag:
        stmt = stmt.where(Idea.tags.contains([ctx.filters.tag]))
    return [(i, status) for i, status in (await db.execute(stmt)).all()]


def tasks_from_ideas(ctx: Ctx, idea_ids: set[int]) -> list[TaskRow]:
    """Board and tag filters do not apply: the funnel counts every task an idea produced."""
    return [t for t in ctx.everything if t.idea_id in idea_ids]


async def ideas_funnel(db: AsyncSession, ctx: Ctx) -> schemas.IdeasFunnelOut:
    found = await _ideas(db, ctx)
    counts = {s.value: 0 for s in IdeaStatus}
    for _, status in found:
        counts[status] += 1
    produced = tasks_from_ideas(ctx, {i for i, _ in found})
    return schemas.IdeasFunnelOut(**counts, tasks_from_ideas=len(produced))


def completion(ctx: Ctx) -> schemas.CompletionOut:
    """Done entries in the period against tasks created in it (REQ-TT-017-03)."""
    done, created = len(throughput_items(ctx)), len(created_items(ctx))
    rate = round(100 * done / created, 1) if created else None
    return schemas.CompletionOut(rate=rate, done=done, created=created)


def _group_keys(ctx: Ctx, item: Item, kind: str) -> list[str]:
    """The groups one done entry belongs to (a task with several tags is in each)."""
    if kind == "board":
        return [f"board:{ctx.columns[item.task.column_id].board_slug}"]
    if kind == "tag":
        return [f"tag:{t}" for t in item.task.tags] or ["tag:"]
    return [f"priority:{item.task.priority}"]


def done_by_items(ctx: Ctx, group: str) -> list[Item]:
    kind = group.split(":", 1)[0]
    if kind not in ("board", "tag", "priority"):
        raise Invalid(f"group must start with board:, tag: or priority:, not {group!r}")
    return [i for i in throughput_items(ctx) if group in _group_keys(ctx, i, kind)]


def done_by(ctx: Ctx) -> schemas.DoneByOut:
    """The period's done entries per board (current board), tag and priority (REQ-TT-017-05)."""
    items = throughput_items(ctx)

    def count(kind: str) -> dict[str, int]:
        out: dict[str, int] = {}
        for item in items:
            for key in _group_keys(ctx, item, kind):
                out[key] = out.get(key, 0) + 1
        return out

    boards_seen: dict[str, tuple[float, str]] = {}
    for col in ctx.columns.values():
        if ctx.board_id is None or col.board_id == ctx.board_id:
            boards_seen[f"board:{col.board_slug}"] = (col.board_position, col.board_name)
    by_board, by_tag, by_priority = count("board"), count("tag"), count("priority")
    return schemas.DoneByOut(
        board=[
            schemas.GroupCount(key=k, label=name, count=by_board.get(k, 0))
            for k, (_, name) in sorted(boards_seen.items(), key=lambda kv: kv[1])
        ],
        tag=[
            schemas.GroupCount(key=k, label=k[4:] or NO_TAG, count=n)
            for k, n in sorted(by_tag.items(), key=lambda kv: (kv[0] == "tag:", kv[0]))
        ],
        priority=[
            schemas.GroupCount(
                key=f"priority:{p}", label=p.capitalize(), count=by_priority.get(f"priority:{p}", 0)
            )
            for p in PRIORITIES
        ],
    )


def lead_week_items(ctx: Ctx, week: date | None) -> list[Item]:
    return [i for i in lead_items(ctx) if week is None or ctx.week_of(i.at) == week]


def lead_trend(ctx: Ctx) -> list[schemas.LeadWeek]:
    """Weekly median and p85 lead time of the tasks first done that week (REQ-TT-017-06)."""
    out = []
    for week in ctx.weeks:
        d = _duration(lead_week_items(ctx, week), lambda i: i.task.created_at)
        out.append(
            schemas.LeadWeek(
                week=week.isoformat(), median_days=d.median_days, p85_days=d.p85_days, count=d.count
            )
        )
    return out


def _local_day(ctx: Ctx, when: datetime) -> date:
    return when.astimezone(ctx.tz).date()


def on_time_items(ctx: Ctx) -> list[Item]:
    """First done in the period, with a due date, on or before it (REQ-TT-017-04)."""
    return [
        i for i in lead_items(ctx) if i.task.due_date and _local_day(ctx, i.at) <= i.task.due_date
    ]


def late_items(ctx: Ctx) -> list[Item]:
    out = []
    for i in lead_items(ctx):
        if i.task.due_date and _local_day(ctx, i.at) > i.task.due_date:
            late = (_local_day(ctx, i.at) - i.task.due_date).days
            out.append(Item(i.task, i.at, i.column_id, days=late))
    return out


def on_time(ctx: Ctx) -> schemas.OnTimeOut:
    sample = lead_items(ctx)
    return schemas.OnTimeOut(
        on_time=len(on_time_items(ctx)),
        late=len(late_items(ctx)),
        no_due_date=sum(1 for i in sample if not i.task.due_date),
    )


def planned_items(ctx: Ctx) -> list[Item]:
    """First done in the period with a start and a due date; days = actual − planned."""
    out = []
    for i in lead_items(ctx):
        t = i.task
        if t.start_date and t.due_date:
            actual = (_local_day(ctx, i.at) - t.start_date).days
            out.append(Item(t, i.at, i.column_id, days=actual - (t.due_date - t.start_date).days))
    return out


def planned(ctx: Ctx) -> schemas.PlannedOut:
    items = planned_items(ctx)
    plan = [float((i.task.due_date - i.task.start_date).days) for i in items]
    actual = [p + i.days for p, i in zip(plan, items, strict=True)]
    return schemas.PlannedOut(
        count=len(items),
        median_planned_days=percentile(plan, 0.5),
        median_actual_days=percentile(actual, 0.5),
        longer=sum(1 for i in items if i.days > 0),
    )


def due_soon_items(ctx: Ctx, days: int) -> list[Item]:
    """Open tasks due from today to today + days − 1 (REQ-TT-017-07); the period does not apply."""
    last = ctx.today + timedelta(days=days - 1)
    soon = [t for t in open_tasks(ctx) if t.due_date and ctx.today <= t.due_date <= last]
    soon.sort(key=lambda t: (t.due_date, t.created_at))
    return [Item(t, ctx.local_midnight(t.due_date)) for t in soon]


def overdue_age_items(ctx: Ctx, bucket: str) -> list[Item]:
    """Overdue tasks whose days late fall in the bucket (REQ-TT-017-08)."""
    found = next((b for b in OVERDUE_BUCKETS if b[0] == bucket), None)
    if found is None:
        raise Invalid(f"bucket must be one of {', '.join(b[0] for b in OVERDUE_BUCKETS)}")
    _, low, high = found
    out = []
    for t in overdue_tasks(ctx):
        late = (ctx.today - t.due_date).days
        if late >= low and (high is None or late <= high):
            out.append(Item(t, ctx.local_midnight(t.due_date), days=late))
    return out


def no_due_items(ctx: Ctx) -> list[Item]:
    return [Item(t, t.created_at) for t in oldest_open_tasks(ctx) if not t.due_date]


def dates(ctx: Ctx) -> schemas.DatesOut:
    open_total = len(open_tasks(ctx))
    no_due = len(no_due_items(ctx))
    return schemas.DatesOut(
        due_soon_7=len(due_soon_items(ctx, 7)),
        due_soon_14=len(due_soon_items(ctx, 14)),
        overdue_age=[
            schemas.GroupCount(key=key, label=f"{key} days", count=len(overdue_age_items(ctx, key)))
            for key, _, _ in OVERDUE_BUCKETS
        ],
        no_due=no_due,
        open_total=open_total,
        no_due_share=round(100 * no_due / open_total, 1) if open_total else None,
        planned=planned(ctx),
    )


async def _milestones(db: AsyncSession, ctx: Ctx) -> list[Milestone]:
    rows = await db.scalars(
        select(Milestone)
        .where(Milestone.project_id == ctx.project_id)
        .order_by(Milestone.target_date, Milestone.id)
    )
    return list(rows.all())


def milestone_items(ctx: Ctx, milestone_id: int) -> list[Item]:
    """Every task of the milestone the filters let through; the period does not apply."""
    tasks = [t for t in ctx.tasks if t.milestone_id == milestone_id]
    return [Item(t, t.created_at) for t in sorted(tasks, key=lambda t: t.created_at)]


async def milestone_progress(db: AsyncSession, ctx: Ctx) -> list[schemas.MilestoneProgressOut]:
    """Each milestone with its done and total tasks, and whether it is at risk (REQ-TT-017-11)."""
    out = []
    for m in await _milestones(db, ctx):
        tasks = [i.task for i in milestone_items(ctx, m.id)]
        done = sum(1 for t in tasks if not ctx.is_open(t))
        still_open = len(tasks) - done
        soon = (m.target_date - ctx.today).days <= AT_RISK_DAYS
        out.append(
            schemas.MilestoneProgressOut(
                milestone_id=m.id,
                name=m.name,
                target_date=m.target_date,
                done=done,
                total=len(tasks),
                at_risk=bool(still_open and soon),
            )
        )
    return out


# --- Flow (TT-018): every number below comes from one replay of each task's moves ----------
@dataclass
class Visit:
    """A stay of a task in one column: from the move (or creation) that put it there to the next
    move out, or `None` while it is still there."""

    task: TaskRow
    column_id: int | None
    entered: datetime
    left: datetime | None


def visits(ctx: Ctx, task: TaskRow) -> list[Visit]:
    moves = ctx.moves.get(task.id, [])
    column, entered, out = (moves[0].src if moves else task.column_id), task.created_at, []
    for m in moves:
        out.append(Visit(task, column, entered, m.at))
        column, entered = m.dst, m.at
    out.append(Visit(task, column, entered, None))
    return out


def _flow_sample(ctx: Ctx) -> dict[int, tuple[TaskRow, datetime]]:
    """Tasks first done in the period, with that first done entry (the lead-time sample)."""
    return {i.task.id: (i.task, i.at) for i in lead_items(ctx)}


def column_seconds(ctx: Ctx) -> dict[int | None, list[tuple[TaskRow, float]]]:
    """Per column, each sample task's total seconds there before its first done entry (B1)."""
    out: dict[int | None, dict[int, tuple[TaskRow, float]]] = {}
    for task, done_at in _flow_sample(ctx).values():
        for v in visits(ctx, task):
            if v.entered >= done_at:
                break
            seconds = (min(v.left or ctx.now, done_at) - v.entered).total_seconds()
            per_task = out.setdefault(v.column_id, {})
            previous = per_task.get(task.id, (task, 0.0))[1]
            per_task[task.id] = (task, previous + seconds)
    return {c: list(per_task.values()) for c, per_task in out.items()}


def time_in_column_items(ctx: Ctx, column_id: int | None) -> list[Item]:
    rows = column_seconds(ctx).get(column_id, [])
    return [Item(t, t.created_at, column_id, days=_days(s)) for t, s in rows]


def waiting_now_items(ctx: Ctx, column_id: int | None) -> list[Item]:
    """Open tasks in the column now, with the days of their current visit (REQ-TT-018-02)."""
    out = []
    for task in open_tasks(ctx):
        current = visits(ctx, task)[-1]
        if column_id is None or current.column_id == column_id:
            days = _days((ctx.now - current.entered).total_seconds())
            out.append(Item(task, current.entered, current.column_id, days=days))
    return sorted(out, key=lambda i: i.at)


def _flow_columns(ctx: Ctx, extra_ids: set[int | None]) -> list[tuple[int, ColumnRow | None]]:
    """Columns of the boards in view in board order, then deleted columns seen in the history."""
    shown = [c for c in ctx.columns.values() if ctx.board_id in (None, c.board_id)]
    shown.sort(key=lambda c: (c.board_position, c.board_id, c.position))
    gone = sorted(i for i in extra_ids if i is not None and i not in ctx.columns)
    return [(c.id, c) for c in shown] + [(i, None) for i in gone]


def column_times(ctx: Ctx) -> list[schemas.ColumnTime]:
    seconds = column_seconds(ctx)
    waiting: dict[int, int] = {}
    for item in waiting_now_items(ctx, None):
        waiting[item.column_id] = waiting.get(item.column_id, 0) + 1
    out = []
    for column_id, col in _flow_columns(ctx, set(seconds)):
        values = [s for _, s in seconds.get(column_id, [])]
        out.append(
            schemas.ColumnTime(
                column_id=column_id,
                name=col.name if col else DELETED_COLUMN,
                board_id=col.board_id if col else None,
                board_name=col.board_name if col else None,
                is_done=bool(col and col.is_done),
                median_days=_days(percentile(values, 0.5)),
                p85_days=_days(percentile(values, 0.85)),
                count=len(values),
                waiting=waiting.get(column_id, 0),
            )
        )
    return out


def review_column(ctx: Ctx, review: int | None) -> ColumnRow | None:
    """The picked column, else the first column named "Review" of the board in view (or of the
    first board that has one), else none (REQ-TT-018-04)."""
    if review is not None:
        if review not in ctx.columns:
            raise Invalid("review must be the id of a column of this project")
        return ctx.columns[review]
    shown = [c for c in ctx.columns.values() if ctx.board_id in (None, c.board_id)]
    shown.sort(key=lambda c: (c.board_position, c.board_id, c.position))
    return next((c for c in shown if c.name.strip().lower() == "review"), None)


def reviewed(ctx: Ctx, col: ColumnRow | None) -> schemas.DurationOut | None:
    if col is None:
        return None
    seconds = [s for _, s in column_seconds(ctx).get(col.id, [])]
    return schemas.DurationOut(
        median_days=_days(percentile(seconds, 0.5)),
        p85_days=_days(percentile(seconds, 0.85)),
        count=len(seconds),
    )


def sent_back_items(ctx: Ctx) -> list[Item]:
    """Every move in the period to a column of the same board with a lower position (REQ-TT-018-06).
    Positions are today's; a move across boards or with a deleted column is not backward."""
    out = []
    for task in ctx.tasks:
        for m in ctx.moves.get(task.id, []):
            src, dst = ctx.columns.get(m.src), ctx.columns.get(m.dst)
            if not (src and dst and ctx.in_window(m.at)):
                continue
            if src.board_id == dst.board_id and dst.position < src.position:
                out.append(Item(task, m.at, dst.id, from_column=src.id))
    return sorted(out, key=lambda i: i.at)


def sent_back(ctx: Ctx) -> schemas.SentBackOut:
    moves = sent_back_items(ctx)
    tasks = len({i.task.id for i in moves})
    done = len({i.task.id for i in throughput_items(ctx)})
    rate = round(100 * tasks / done, 1) if done else None
    return schemas.SentBackOut(tasks=tasks, moves=len(moves), done=done, rate=rate)


def cumulative_flow(ctx: Ctx) -> schemas.CumulativeFlowOut:
    """Tasks in each column at the end of each day, or week (REQ-TT-018-07)."""
    shown = [col for _, col in _flow_columns(ctx, set())]
    shown.sort(key=lambda c: not c.is_done)  # stable: done columns first, board order kept
    index = {c.id: n for n, c in enumerate(shown)}
    first_day = ctx.today - timedelta(days=ctx.filters.period - 1)
    if ctx.filters.period <= DAILY_UP_TO:
        days = [first_day + timedelta(days=n) for n in range(ctx.filters.period)]
    else:
        days = [min(w + timedelta(days=6), ctx.today) for w in ctx.weeks]
    stays = [v for t in ctx.tasks for v in visits(ctx, t) if v.column_id in index]
    points = []
    for day in days:
        moment = min(ctx.local_midnight(day + timedelta(days=1)), ctx.now)
        counts = [0] * len(shown)
        for v in stays:
            if v.entered <= moment and (v.left is None or v.left > moment):
                counts[index[v.column_id]] += 1
        points.append(schemas.FlowPoint(day=day, counts=counts))
    return schemas.CumulativeFlowOut(
        columns=[
            schemas.FlowColumn(
                column_id=c.id, name=c.name, board_name=c.board_name, is_done=c.is_done
            )
            for c in shown
        ],
        points=points,
    )


def cycle_scatter(ctx: Ctx) -> schemas.ScatterOut:
    """One dot per task of the cycle-time sample, with the tile's median and p85 (REQ-TT-018-08)."""
    items = cycle_items(ctx)
    tile = _duration(items, lambda i: i.started_at)
    return schemas.ScatterOut(
        points=[
            schemas.ScatterPoint(
                task_id=i.task.id,
                key=i.task.key,
                title=i.task.title,
                board_slug=ctx.columns[i.task.column_id].board_slug,
                done_at=i.at,
                days=_days((i.at - i.started_at).total_seconds()),
            )
            for i in items
        ],
        median_days=tile.median_days,
        p85_days=tile.p85_days,
    )


def age_items(ctx: Ctx, bucket: str) -> list[Item]:
    """Open tasks whose whole days since creation fall in the bucket (REQ-TT-018-09)."""
    found = next((b for b in AGE_BUCKETS if b[0] == bucket), None)
    if found is None:
        raise Invalid(f"bucket must be one of {', '.join(b[0] for b in AGE_BUCKETS)}")
    _, low, high = found
    out = []
    for t in oldest_open_tasks(ctx):
        age = (ctx.today - _local_day(ctx, t.created_at)).days
        if age >= low and (high is None or age <= high):
            out.append(Item(t, t.created_at, days=float(age)))
    return out


async def flow(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    *,
    period: int = 30,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    review: int | None = None,
) -> schemas.FlowOut:
    """The Flow tab: where the work spends its time (project admins only, like every KPI)."""
    ctx = await _context(db, principal, project_ref, _filters(period, board, tag, tz))
    col = review_column(ctx, review)
    return schemas.FlowOut(
        project_id=ctx.project_id,
        period=ctx.filters.period,
        board=str(ctx.filters.board) if ctx.filters.board is not None else None,
        tag=ctx.filters.tag,
        tz=ctx.filters.tz,
        window_start=ctx.start,
        window_end=ctx.now,
        columns=column_times(ctx),
        review_column_id=col.id if col else None,
        review_column_name=col.name if col else None,
        reviewed=reviewed(ctx, col),
        sent_back=sent_back(ctx),
        cumulative_flow=cumulative_flow(ctx),
        cycle_scatter=cycle_scatter(ctx),
        age=[
            schemas.GroupCount(key=key, label=f"{key} days", count=len(age_items(ctx, key)))
            for key, _, _ in AGE_BUCKETS
        ],
        open_total=len(open_tasks(ctx)),
    )


def _per_week(ctx: Ctx, items: list[Item]) -> dict[date, int]:
    counts = dict.fromkeys(ctx.weeks, 0)
    for item in items:
        counts[ctx.week_of(item.at)] += 1
    return counts


def _weeks(ctx: Ctx, counts: dict[date, int]) -> list[schemas.WeekCount]:
    return [schemas.WeekCount(week=w.isoformat(), count=counts[w]) for w in ctx.weeks]


def parent_tasks(ctx: Ctx) -> dict[int, list[TaskRow]]:
    """Parents that pass the filters, with all their subtasks wherever they sit (TT-020 P2)."""
    children: dict[int, list[TaskRow]] = {}
    for t in ctx.everything:
        if t.parent_id is not None:
            children.setdefault(t.parent_id, []).append(t)
    return {p.id: children[p.id] for p in ctx.tasks if p.id in children}


def subtasks_done_parents(ctx: Ctx) -> list[TaskRow]:
    """Parents whose subtasks are all in done columns (a missing column is never done)."""
    by_id = {t.id: t for t in ctx.tasks}
    parents = parent_tasks(ctx)
    return sorted(
        (by_id[p] for p, kids in parents.items() if all(ctx.is_done(k.column_id) for k in kids)),
        key=lambda t: t.created_at,
    )


def ready_to_close(ctx: Ctx) -> list[TaskRow]:
    return [t for t in subtasks_done_parents(ctx) if ctx.is_open(t)]


def subtask_progress(ctx: Ctx) -> schemas.SubtasksOut:
    parents = len(parent_tasks(ctx))
    done = len(subtasks_done_parents(ctx))
    return schemas.SubtasksOut(
        parents=parents,
        fully_done=done,
        share=round(100 * done / parents, 1) if parents else None,
        ready_to_close=len(ready_to_close(ctx)),
    )


async def board_rows(
    db: AsyncSession, ctx: Ctx, blocked: list[TaskRow]
) -> list[schemas.BoardRowOut]:
    """The board comparison (REQ-TT-020-01): the page's own lists, grouped by each task's board,
    so the rows add up to the page and each number is its drill-down with that board."""
    if ctx.board_id is not None:
        return []
    boards = (
        await db.execute(
            select(Board.id, Board.name, Board.slug)
            .where(Board.project_id == ctx.project_id)
            .order_by(Board.position, Board.id)
        )
    ).all()

    def board_of(task: TaskRow) -> int:
        return ctx.columns[task.column_id].board_id

    def count(tasks) -> dict[int, int]:
        out: dict[int, int] = {}
        for t in tasks:
            out[board_of(t)] = out.get(board_of(t), 0) + 1
        return out

    done_items = throughput_items(ctx)
    sent = sent_back_items(ctx)
    open_n = count(open_tasks(ctx))
    done_n = count(i.task for i in done_items)
    progress_n = count(in_progress_tasks(ctx))
    blocked_n = count(blocked)
    overdue_n = count(overdue_tasks(ctx))
    sent_n = count(i.task for i in sent)
    lead: dict[int, list[float]] = {}
    for i in lead_items(ctx):
        lead.setdefault(board_of(i.task), []).append((i.at - i.task.created_at).total_seconds())
    done_tasks: dict[int, set[int]] = {}
    for i in done_items:
        done_tasks.setdefault(board_of(i.task), set()).add(i.task.id)
    sent_tasks: dict[int, set[int]] = {}
    for i in sent:
        sent_tasks.setdefault(board_of(i.task), set()).add(i.task.id)
    first = first_columns(ctx)
    progress_by_column: dict[int, int] = {}
    for t in in_progress_tasks(ctx):
        progress_by_column[t.column_id] = progress_by_column.get(t.column_id, 0) + 1

    rows = []
    for board_id, name, slug in boards:
        middle = [
            c
            for c in ctx.columns.values()
            if c.board_id == board_id and c.id not in first and not c.is_done
        ]
        limits = [c.wip_limit for c in middle if c.wip_limit is not None]
        over = sum(
            1
            for c in middle
            if c.wip_limit is not None and progress_by_column.get(c.id, 0) > c.wip_limit
        )
        done_count = len(done_tasks.get(board_id, set()))
        rows.append(
            schemas.BoardRowOut(
                board_id=board_id,
                name=name,
                slug=slug,
                open=open_n.get(board_id, 0),
                done=done_n.get(board_id, 0),
                in_progress=progress_n.get(board_id, 0),
                wip_limit=sum(limits) if limits else None,
                columns_over_limit=over,
                blocked=blocked_n.get(board_id, 0),
                overdue=overdue_n.get(board_id, 0),
                lead_median_days=_days(percentile(lead.get(board_id, []), 0.5)),
                lead_count=len(lead.get(board_id, [])),
                sent_back=sent_n.get(board_id, 0),
                rework_rate=(
                    round(100 * len(sent_tasks.get(board_id, set())) / done_count, 1)
                    if done_count
                    else None
                ),
            )
        )
    return rows


async def summary(db: AsyncSession, ctx: Ctx) -> schemas.KpisOut:
    done = _per_week(ctx, throughput_items(ctx))
    created = _per_week(ctx, created_items(ctx))
    blocked = await blocked_tasks(db, ctx)
    late = overdue_tasks(ctx)
    return schemas.KpisOut(
        project_id=ctx.project_id,
        period=ctx.filters.period,
        board=str(ctx.filters.board) if ctx.filters.board is not None else None,
        tag=ctx.filters.tag,
        tz=ctx.filters.tz,
        window_start=ctx.start,
        window_end=ctx.now,
        throughput=schemas.ThroughputOut(total=sum(done.values()), weeks=_weeks(ctx, done)),
        lead_time=_duration(lead_items(ctx), lambda i: i.task.created_at),
        cycle_time=_duration(cycle_items(ctx), lambda i: i.started_at),
        wip=_wip(ctx),
        blocked=schemas.BlockedOut(
            count=len(blocked),
            tasks=[
                schemas.AgedTask(task_id=t.id, key=t.key, title=t.title, age_days=_age(ctx, t))
                for t in blocked
            ],
        ),
        overdue=schemas.OverdueOut(
            count=len(late),
            tasks=[
                schemas.OverdueTask(
                    task_id=t.id,
                    key=t.key,
                    title=t.title,
                    due_date=t.due_date,
                    days_overdue=(ctx.today - t.due_date).days,
                )
                for t in late[:LIST_LIMIT]
            ],
        ),
        oldest_open=schemas.OldestOpenOut(
            tasks=[
                schemas.AgedTask(task_id=t.id, key=t.key, title=t.title, age_days=_age(ctx, t))
                for t in oldest_open_tasks(ctx)[:LIST_LIMIT]
            ]
        ),
        claude_share=claude_share(ctx),
        ideas_funnel=await ideas_funnel(db, ctx),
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
        completion=completion(ctx),
        done_by=done_by(ctx),
        lead_trend=lead_trend(ctx),
        on_time=on_time(ctx),
        dates=dates(ctx),
        milestones=await milestone_progress(db, ctx),
        boards=await board_rows(db, ctx, blocked),
        subtasks=subtask_progress(ctx),
    )


# --- Blocked (TT-019) ---------------------------------------------------------------------
# A task is blocked by B while a `blocks` link B -> task exists, B is open and not deleted, and the
# task itself is open. The spans are replayed from the activity log (REQ-TT-019-01).

Span = tuple[datetime, datetime]


def _clip(spans: list[Span], start: datetime, end: datetime) -> list[Span]:
    return [(max(a, start), min(b, end)) for a, b in spans if min(b, end) > max(a, start)]


def _merge(spans: list[Span]) -> list[Span]:
    out: list[Span] = []
    for a, b in sorted(spans):
        if out and a <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], b))
        else:
            out.append((a, b))
    return out


def _minus(spans: list[Span], holes: list[Span]) -> list[Span]:
    """`spans` without the parts covered by `holes`."""
    out = []
    for a, b in spans:
        cursor = a
        for h0, h1 in sorted(holes):
            if h1 <= cursor or h0 >= b:
                continue
            if h0 > cursor:
                out.append((cursor, h0))
            cursor = max(cursor, h1)
        if cursor < b:
            out.append((cursor, b))
    return out


def _done_spans(ctx: Ctx, task: TaskRow) -> list[Span]:
    """When the task sat in a done column, from its moves (open spans end now)."""
    moves = ctx.moves.get(task.id, [])
    column = moves[0].src if moves else task.column_id
    spans, since = [], task.created_at if ctx.is_done(column) else None
    for m in moves:
        if since is None and ctx.is_done(m.dst):
            since = m.at
        elif since is not None and not ctx.is_done(m.dst):
            spans.append((since, m.at))
            since = None
    if since is not None:
        spans.append((since, ctx.now))
    return spans


def _total_days(spans: list[Span]) -> float:
    return _days(sum((b - a).total_seconds() for a, b in spans)) or 0.0


@dataclass
class Blocking:
    intervals: dict[int, list[Span]]  # blocked task id -> merged blocked intervals
    pairs: dict[tuple[int, int], list[Span]]  # (blocker, blocked) -> its own blocked spans
    current: set[tuple[int, int]]  # pairs whose link exists now


async def _blocking(db: AsyncSession, ctx: Ctx) -> Blocking:
    """Replay link and deletion history into blocked intervals per task (REQ-TT-019-01)."""
    rows = await db.execute(
        select(
            ActivityLog.entity_id, ActivityLog.action, ActivityLog.created_at, ActivityLog.payload
        )
        .join(Task, Task.id == ActivityLog.entity_id)
        .where(
            Task.project_id == ctx.project_id,
            ActivityLog.entity_type == "task",
            ActivityLog.action.in_(("linked", "unlinked")),
        )
        .order_by(ActivityLog.created_at, ActivityLog.id)
    )
    events: dict[tuple[int, int], list[tuple[datetime, bool]]] = {}
    for task_id, action, when, payload in rows.all():
        other = payload.get("other")
        if action == "linked" and payload.get("kind") == "blocked_by":
            events.setdefault((other, task_id), []).append((when, True))
        elif action == "unlinked":  # the row has no kind: any unlink ends the pair (C4)
            events.setdefault((other, task_id), []).append((when, False))
    links = await db.execute(
        select(TaskLink.source_id, TaskLink.target_id, TaskLink.created_at)
        .join(Task, Task.id == TaskLink.target_id)
        .where(Task.project_id == ctx.project_id, TaskLink.type == "blocks")
    )
    current = set()
    for source, target, made in links.all():
        current.add((source, target))
        if not any(on for _, on in events.get((source, target), [])):
            events.setdefault((source, target), []).insert(0, (made, True))  # before history
    deleted_rows = await db.execute(
        select(ActivityLog.entity_id, ActivityLog.created_at).where(
            ActivityLog.entity_type == "task",
            ActivityLog.action == "deleted",
            ActivityLog.payload["project_id"].as_integer() == ctx.project_id,
        )
    )
    deleted = {task_id: when for task_id, when in deleted_rows.all()}
    by_id = {t.id: t for t in ctx.everything}
    done = {t.id: _done_spans(ctx, t) for t in ctx.everything}

    pairs: dict[tuple[int, int], list[Span]] = {}
    for (blocker, blocked), changes in events.items():
        if blocked not in by_id:
            continue
        spans, since = [], None
        for when, on in sorted(changes, key=lambda c: c[0]):
            if on and since is None:
                since = when
            elif not on and since is not None:
                spans.append((since, when))
                since = None
        if since is not None:
            spans.append((since, ctx.now))
        end = deleted.get(blocker, ctx.now) if blocker not in by_id else ctx.now
        spans = _clip(spans, by_id[blocked].created_at, end)
        spans = _minus(spans, done.get(blocker, []) + done[blocked])
        if spans:
            pairs[(blocker, blocked)] = spans
    intervals: dict[int, list[Span]] = {}
    for (_, blocked), spans in pairs.items():
        intervals.setdefault(blocked, []).extend(spans)
    return Blocking({k: _merge(v) for k, v in intervals.items()}, pairs, current)


def blocked_time_items(ctx: Ctx, b: Blocking) -> list[Item]:
    """The sample (first done in the period) with how long each was blocked (REQ-TT-019-03)."""
    out = []
    for i in lead_items(ctx):
        spans = _clip(b.intervals.get(i.task.id, []), i.task.created_at, i.at)
        seconds = sum((e - s).total_seconds() for s, e in spans)
        out.append(
            Item(
                i.task, i.at, i.column_id, blocked_days=_total_days(spans), blocked_seconds=seconds
            )
        )
    return out


def _week_end(ctx: Ctx, week: date) -> datetime:
    return min(ctx.local_midnight(week + timedelta(days=7)), ctx.now)


def blocked_week_items(ctx: Ctx, b: Blocking, week: date) -> list[Item]:
    """Tasks blocked (and open) at the end of the week (REQ-TT-019-04)."""
    end = _week_end(ctx, week)
    out = []
    for task in ctx.tasks:
        hit = next((s for s in b.intervals.get(task.id, []) if s[0] <= end <= s[1]), None)
        if hit and task.created_at <= end:
            out.append(Item(task, hit[0], blocked_days=_total_days([(hit[0], end)])))
    return sorted(out, key=lambda i: i.at)


def top_blocker_items(ctx: Ctx, b: Blocking) -> list[Item]:
    """Open tasks that block open, filtered tasks now; most blocked first (REQ-TT-019-05)."""
    open_here = {t.id for t in open_tasks(ctx)}
    by_id = {t.id: t for t in ctx.everything}
    found: dict[int, list[float]] = {}
    for blocker, blocked in b.current:
        if blocked not in open_here or blocker not in by_id or not ctx.is_open(by_id[blocker]):
            continue
        now_span = next((s for s in b.pairs.get((blocker, blocked), []) if s[1] >= ctx.now), None)
        length = _total_days([now_span]) if now_span else 0.0
        found.setdefault(blocker, []).append(length)
    ranked = sorted(found.items(), key=lambda kv: (-len(kv[1]), -max(kv[1]), kv[0]))
    return [
        Item(by_id[i], by_id[i].created_at, blocked_days=max(lengths), blocks=len(lengths))
        for i, lengths in ranked
    ]


async def blockers_summary(db: AsyncSession, ctx: Ctx) -> schemas.BlockersOut:
    b = await _blocking(db, ctx)
    sample = blocked_time_items(ctx, b)
    values = [i.blocked_days for i in sample]
    ever = sum(1 for i in sample if i.blocked_seconds > 0)
    median = percentile(values, 0.5)
    top = top_blocker_items(ctx, b)
    return schemas.BlockersOut(
        sample=len(sample),
        blocked_count=ever,
        median_blocked_days=None if median is None else round(median, 1),
        share_blocked=round(100 * ever / len(sample), 1) if sample else None,
        weeks=[
            schemas.WeekCount(week=w.isoformat(), count=len(blocked_week_items(ctx, b, w)))
            for w in ctx.weeks
        ],
        top=[
            schemas.TopBlocker(
                task_id=i.task.id,
                key=i.task.key,
                title=i.task.title,
                board_name=ctx.columns[i.task.column_id].board_name,
                board_slug=ctx.columns[i.task.column_id].board_slug,
                blocks=i.blocks,
                longest_days=i.blocked_days,
            )
            for i in top[:TOP_BLOCKERS_SHOWN]
        ],
        top_total=len(top),
    )


async def blockers(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    *,
    period: int = 30,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
) -> schemas.BlockersOut:
    """The Blockers tab (TT-019); project admins only, like every KPI."""
    filters = _filters(period, board, tag, tz)
    return await blockers_summary(db, await _context(db, principal, project_ref, filters))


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
    return await summary(db, await _context(db, principal, project_ref, filters))


async def _drill_items(
    db: AsyncSession,
    ctx: Ctx,
    kpi: str,
    week: date | None,
    column: int | None,
    actor: str | None,
    group: str | None = None,
    days: int | None = None,
    bucket: str | None = None,
    milestone: int | None = None,
    review: int | None = None,
    target: str | None = None,
) -> list[Item]:
    def plain(tasks):  # a task listed for its own sake: it enters at its creation
        return [Item(t, t.created_at) for t in tasks]

    def only_week(items):
        return [i for i in items if week is None or ctx.week_of(i.at) == week]

    def only_actor(items):
        return [i for i in items if actor is None or i.actor == actor]

    if kpi == "throughput":
        return only_week(throughput_items(ctx))
    if kpi == "created":
        return only_week(only_actor(claude_created_items(ctx)))
    if kpi == "activity":
        return only_week(only_actor(ctx.activity))
    if kpi == "lead_time":
        return lead_items(ctx)
    if kpi == "cycle_time":
        return cycle_items(ctx)
    if kpi == "wip":
        return plain(t for t in open_tasks(ctx) if column in (None, t.column_id))
    if kpi == "blocked":
        return plain(await blocked_tasks(db, ctx))
    if kpi == "overdue":
        return [Item(t, ctx.local_midnight(t.due_date)) for t in overdue_tasks(ctx)]
    if kpi == "oldest_open":
        return plain(oldest_open_tasks(ctx))
    if kpi == "ideas":
        return plain(tasks_from_ideas(ctx, {i for i, _ in await _ideas(db, ctx)}))
    if kpi == "done_by":
        if not group:
            raise Invalid("done_by needs a group, e.g. board:<slug>, tag:<name> or priority:high")
        return done_by_items(ctx, group)
    if kpi == "lead_week":
        return lead_week_items(ctx, week)
    if kpi == "on_time":
        return on_time_items(ctx)
    if kpi == "late":
        return late_items(ctx)
    if kpi == "planned":
        return planned_items(ctx)
    if kpi == "due_soon":
        if (days or 7) not in SOON_DAYS:
            raise Invalid("days must be 7 or 14")
        return due_soon_items(ctx, days or 7)
    if kpi == "overdue_age":
        return overdue_age_items(ctx, bucket or "")
    if kpi == "no_due":
        return no_due_items(ctx)
    if kpi == "time_in_column":
        return time_in_column_items(ctx, column)
    if kpi == "waiting_now":
        return waiting_now_items(ctx, column)
    if kpi == "age":
        return age_items(ctx, bucket or "")
    if kpi == "sent_back":
        return sent_back_items(ctx)
    if kpi == "in_progress":
        return plain(in_progress_tasks(ctx))
    if kpi == "parents":
        by_id = {t.id: t for t in ctx.tasks}
        return plain(sorted((by_id[p] for p in parent_tasks(ctx)), key=lambda t: t.created_at))
    if kpi == "subtasks_done":
        return plain(subtasks_done_parents(ctx))
    if kpi == "ready_to_close":
        return plain(ready_to_close(ctx))
    if kpi == "reviewed":
        col = review_column(ctx, review)
        return time_in_column_items(ctx, col.id) if col else []
    if kpi == "milestone":
        if milestone is None or milestone not in {m.id for m in await _milestones(db, ctx)}:
            raise Invalid("milestone must be the id of a milestone of this project")
        return milestone_items(ctx, milestone)
    if kpi == "blocked_time":
        return [i for i in blocked_time_items(ctx, await _blocking(db, ctx)) if i.blocked_seconds]
    if kpi == "blocked_week":
        if week is None:
            raise Invalid("blocked_week needs week=<monday>")
        return blocked_week_items(ctx, await _blocking(db, ctx), week)
    if kpi == "top_blockers":
        return top_blocker_items(ctx, await _blocking(db, ctx))
    if kpi in ("forecast_remaining", "forecast_history"):
        from app.services import forecast  # imports this module

        return await forecast.drill(db, ctx, kpi, target)
    raise Invalid(f"unknown KPI {kpi!r}: use one of {', '.join(DRILL_KPIS)}")


async def drill(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    kpi: str,
    *,
    period: int = 30,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    week: str | None = None,
    column: int | None = None,
    actor: str | None = None,
    group: str | None = None,
    days: int | None = None,
    bucket: str | None = None,
    milestone: int | None = None,
    review: int | None = None,
    target: str | None = None,
) -> tuple[Ctx, list[Item]]:
    """The items behind one number: what the drill-down and the CSV export both list."""
    filters = _filters(period, board, tag, tz)
    try:
        monday = date.fromisoformat(week) if week else None
    except ValueError as exc:
        raise Invalid(f"week must be a date like 2026-10-26, not {week!r}") from exc
    if actor not in (None, "claude", "user"):
        raise Invalid(f"actor must be claude or user, not {actor!r}")
    ctx = await _context(db, principal, project_ref, filters)
    items = await _drill_items(
        db, ctx, kpi, monday, column, actor, group, days, bucket, milestone, review, target
    )
    return ctx, items


def item_days(ctx: Ctx, kpi: str, item: Item) -> float | int | None:
    """The number a drill-down row stands for, where its KPI has one (days)."""
    if (
        item.days is not None
    ):  # set by the KPI itself (TT-017: days late, overdue, planned vs actual)
        return item.days
    if item.blocked_days is not None:  # TT-019: days blocked, or the longest current block
        return item.blocked_days
    if kpi == "lead_time":
        return _days((item.at - item.task.created_at).total_seconds())
    if kpi == "cycle_time" and item.started_at is not None:
        return _days((item.at - item.started_at).total_seconds())
    if kpi == "overdue" and item.task.due_date is not None:
        return (ctx.today - item.task.due_date).days
    if kpi in ("wip", "blocked", "oldest_open"):
        return _age(ctx, item.task)
    return None


async def tasks_for(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    kpi: str,
    *,
    person: str | None = None,
    **query,
) -> list[schemas.DrillRow]:
    """The tasks behind one number (or one weekly point of it)."""
    from app.services import people  # it builds on this module

    if kpi in people.PERSON_KPIS:  # People tab lists: its own access rules (TT-024)
        keep = ("period", "board", "tag", "tz", "review")
        ctx, items = await people.items_for(
            db, principal, project_ref, kpi, person=person,
            **{k: v for k, v in query.items() if k in keep},
        )  # fmt: skip
        return drill_rows(ctx, items)
    ctx, items = await drill(db, principal, project_ref, kpi, **query)
    return drill_rows(ctx, items)


def drill_rows(ctx: Ctx, items: list[Item]) -> list[schemas.DrillRow]:
    return [
        schemas.DrillRow(
            task_id=i.task.id,
            key=i.task.key,
            title=i.task.title,
            board_name=ctx.columns[i.task.column_id].board_name,
            board_slug=ctx.columns[i.task.column_id].board_slug,
            column_name=ctx.column_name(i.column_id if i.column_id else i.task.column_id),
            at=i.at,
            days=i.days,
            from_column=ctx.column_name(i.from_column) if i.from_column else None,
            to_column=ctx.column_name(i.column_id) if i.from_column else None,
            blocked_days=i.blocked_days,
        )
        for i in items
    ]
