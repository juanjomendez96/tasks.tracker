"""Home (TT-064): all of my work at a glance, read only.

It reuses what exists: My work's open tasks for the highlights, Analytics' lists for an admin's
numbers, the task history's sentences for recent changes, and the notifications list for mentions.
The one write is `record_visit`, the time a person last opened a board of a project in the app,
kept as `last_seen` in their preferences (D6, D7).
"""

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import Text, and_, cast, func, literal, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import (
    ActivityLog,
    Board,
    Column,
    LinkType,
    ProjectMembership,
    Task,
    TaskLink,
    User,
)
from app.services import analytics, clock, my_work, notifications, permissions, projects, tasks
from app.services.principal import Principal

PERIOD = 30  # Analytics' default period: the admin numbers are the page's own (D10)
CHANGES = 10
MENTIONS = 5
WEEK = 7


async def record_visit(db: AsyncSession, principal: Principal, project_id: int) -> None:
    """Note that the person opened a board of the project now; the caller commits. Only a person
    in the app visits: Claude or a token reading a board did not look at it (D7). One statement
    merges one key, so it never overwrites a preference saved at the same time."""
    if principal.channel != "ui":
        return
    seen = func.coalesce(User.preferences["last_seen"], func.jsonb_build_object()).op("||")(
        func.jsonb_build_object(cast(literal(str(project_id)), Text), func.now())
    )
    await db.execute(
        update(User)
        .where(User.id == principal.user_id)
        .values(preferences=User.preferences.op("||")(func.jsonb_build_object("last_seen", seen)))
        .execution_options(synchronize_session=False)
    )


def _not_mine(principal: Principal):
    """History rows other than my own changes in the app (Claude's on my behalf count, D8)."""
    return or_(
        ActivityLog.actor_user_id.is_(None),
        ActivityLog.actor_user_id != principal.user_id,
        ActivityLog.actor != "user",
    )


async def _highlights(
    db: AsyncSession, work: schemas.MyWorkOut, today: date
) -> schemas.HomeHighlights:
    board_of = {c.id: b for b in work.boards for c in b.columns}
    first = {b.columns[0].id for b in work.boards if b.columns}  # columns come by position

    def ref(t: schemas.TaskOut) -> schemas.HomeTask:
        board = board_of[t.column_id]
        return schemas.HomeTask(
            id=t.id,
            key=t.key,
            title=t.title,
            due_date=t.due_date,
            project_slug=board.project_slug,
            board_slug=board.slug,
        )

    blocking = set(
        await db.scalars(
            select(TaskLink.source_id)
            .join(Task, Task.id == TaskLink.target_id)
            .join(Column, Column.id == Task.column_id)
            .where(
                TaskLink.source_id.in_([t.id for t in work.tasks]),
                TaskLink.type == LinkType.blocks.value,
                Column.is_done.is_(False),
            )
        )
    )
    due = [t for t in work.tasks if t.due_date is not None]
    return schemas.HomeHighlights(
        overdue=[ref(t) for t in due if t.due_date < today],
        due_today=[ref(t) for t in due if t.due_date == today],
        due_week=[ref(t) for t in due if today < t.due_date <= today + timedelta(days=WEEK)],
        # Analytics' in-progress rule: open and outside the board's first column (TT-020).
        in_progress=[ref(t) for t in work.tasks if t.column_id not in first],
        blocked=[ref(t) for t in work.tasks if t.blocked],
        blocking=[ref(t) for t in work.tasks if t.id in blocking],
    )


async def _numbers(db: AsyncSession, principal: Principal, project_id: int, tz: str):
    """An admin's numbers, from Analytics' own lists (the drill-down's), so they always agree."""
    ctx = await analytics._context(
        db, principal, project_id, analytics._filters(PERIOD, None, None, tz)
    )
    wip = analytics._wip(ctx)
    return schemas.HomeKpis(
        period=PERIOD,
        throughput=len(analytics.throughput_items(ctx)),
        overdue=len(analytics.overdue_tasks(ctx)),
        wip=wip.total,
        wip_over_limit=wip.over_limit_count,
    )


async def _projects(
    db: AsyncSession, principal: Principal, work: schemas.MyWorkOut, tz: str
) -> list[schemas.HomeProject]:
    """One card per project I am a member of (D9): visible, not archived, not personal."""
    member_of = set(
        await db.scalars(
            select(ProjectMembership.project_id).where(
                ProjectMembership.user_id == principal.user_id
            )
        )
    )
    mine = [
        p
        for p in await projects.list_projects(db, principal)
        if p.id in member_of and not p.personal
    ]
    ids = [p.id for p in mine]
    if not ids:
        return []
    open_counts = dict(
        (
            await db.execute(
                select(Task.project_id, func.count())
                .join(Column, Column.id == Task.column_id)
                .where(Task.project_id.in_(ids), Column.is_done.is_(False))
                .group_by(Task.project_id)
            )
        ).all()
    )
    first_board: dict[int, str] = {}
    for project_id, slug in await db.execute(
        select(Board.project_id, Board.slug)
        .where(Board.project_id.in_(ids))
        .order_by(Board.project_id, Board.position)
    ):
        first_board.setdefault(project_id, slug)
    user = await db.get(User, principal.user_id)
    stored = (user.preferences or {}).get("last_seen", {})
    seen = {p: datetime.fromisoformat(stored[str(p)]) for p in ids if str(p) in stored}
    changed = {p: 0 for p in seen}
    if seen:
        rows = await db.execute(
            select(Task.project_id, func.count())
            .select_from(ActivityLog)
            .join(Task, Task.id == ActivityLog.entity_id)
            .where(
                ActivityLog.entity_type == "task",
                or_(
                    *(
                        and_(Task.project_id == p, ActivityLog.created_at > t)
                        for p, t in seen.items()
                    )
                ),
                _not_mine(principal),
            )
            .group_by(Task.project_id)
        )
        changed.update(dict(rows.all()))
    project_of = {c.id: b.project_id for b in work.boards for c in b.columns}
    out = []
    for p in mine:
        mine_open = sum(
            1
            for t in work.tasks
            if project_of[t.column_id] == p.id and t.assignee_id == principal.user_id
        )
        out.append(
            schemas.HomeProject(
                id=p.id,
                slug=p.slug,
                key=p.key,
                name=p.name,
                color=p.color,
                my_role=p.my_role,
                board_slug=first_board.get(p.id),
                open_tasks=open_counts.get(p.id, 0),
                assigned_to_me=mine_open,
                last_seen=seen.get(p.id),
                changed=changed.get(p.id),
                kpis=await _numbers(db, principal, p.id, tz) if p.my_role == "admin" else None,
            )
        )
    return out


async def _changes(db: AsyncSession, principal: Principal) -> list[schemas.HomeChange]:
    """The latest changes by others to tasks assigned to me or created by me, where I can see them."""
    me = principal.user_id
    created_by_me = select(ActivityLog.entity_id).where(
        ActivityLog.entity_type == "task",
        ActivityLog.action == "created",
        ActivityLog.actor_user_id == me,
    )
    mine = select(Task.id).where(
        permissions.visible_clause(principal, Task.project_id),
        or_(Task.assignee_id == me, Task.id.in_(created_by_me)),
    )
    rows = (
        await db.scalars(
            select(ActivityLog)
            .where(
                ActivityLog.entity_type == "task",
                ActivityLog.entity_id.in_(mine),
                _not_mine(principal),
            )
            .order_by(ActivityLog.id.desc())
            .limit(CHANGES)
        )
    ).all()
    if not rows:
        return []
    found = await db.execute(
        select(Task, Board.slug)
        .join(Column, Column.id == Task.column_id)
        .join(Board, Board.id == Column.board_id)
        .where(Task.id.in_({r.entity_id for r in rows}))
    )
    refs = {
        t.id: schemas.HomeTask(
            id=t.id,
            key=t.key,
            title=t.title,
            due_date=t.due_date,
            project_slug=t.project.slug,
            board_slug=slug,
        )
        for t, slug in found.all()
    }
    sentences = await tasks.activity_out(db, rows)
    return [
        schemas.HomeChange(**s.model_dump(), task=refs[r.entity_id])
        for r, s in zip(rows, sentences, strict=True)
    ]


async def home(db: AsyncSession, principal: Principal, tz: str = "UTC") -> schemas.HomeOut:
    analytics._filters(PERIOD, None, None, tz)  # the time zone, checked as Analytics does
    today = clock.now().astimezone(ZoneInfo(tz)).date()
    work = await my_work.list_my_tasks(db, principal, "open")
    mentions = (await notifications.list_mine(db, principal, MENTIONS)).items
    return schemas.HomeOut(
        highlights=await _highlights(db, work, today),
        projects=await _projects(db, principal, work, tz),
        changes=await _changes(db, principal),
        mentions=[n for n in mentions if n.kind == "mention"],
    )
