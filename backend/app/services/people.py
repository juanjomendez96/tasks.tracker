"""Per-person figures for the Analytics People tab (TT-024). Read only; nothing is written.

Who sees what (TT-016 D8) is decided here, not in the router or the page:
- the project's `people_metrics` setting off: nobody (404);
- not a member of the project (application auditors included): nothing (404);
- project admins: one row per person with activity in the window or a membership, and Claude;
- every other member: only their own row, and only their own lists (403 for anyone else's).

Attribution: an activity row with `actor = "claude"` belongs to Claude (P2), whoever's token it ran
on; that person's row counts it as "via Claude". Every count is the length of the list behind it.
"""

from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import ActivityLog, MemberRole, Project, ProjectMembership, Task, User
from app.services import analytics, projects
from app.services.analytics import Ctx, Item
from app.services.errors import Forbidden, Invalid, NotFound
from app.services.principal import Principal

CLAUDE = "claude"
PERSON_KPIS = (
    "person_done", "person_created", "person_commented", "person_reviews", "person_open_created",
)  # fmt: skip


@dataclass
class Figures:
    done: list[Item] = field(default_factory=list)
    created: list[Item] = field(default_factory=list)
    commented: list[Item] = field(default_factory=list)
    reviews: list[Item] = field(default_factory=list)
    passed: int = 0
    sent_back: int = 0
    open_created: list[Item] = field(default_factory=list)
    via_claude: int = 0
    active: bool = False


@dataclass
class Row:
    """One activity row of a task, reduced to what attribution needs."""

    task_id: int
    action: str
    actor: str
    user_id: int | None
    at: object
    payload: dict


async def _access(
    db: AsyncSession, principal: Principal, project_ref: int | str
) -> tuple[Project, bool]:
    """The project and whether the person sees everyone (True) or only themselves (False)."""
    project = await projects.get_project(db, principal, project_ref)
    if (project.settings or {}).get("people_metrics", True) is False:
        raise NotFound(f"project {project_ref!r} has no per-person numbers")
    role = await db.scalar(
        select(ProjectMembership.role).where(
            ProjectMembership.project_id == project.id,
            ProjectMembership.user_id == principal.user_id,
        )
    )
    if role is None:  # application auditors read projects, but not people's numbers
        raise NotFound(f"project {project_ref!r} not found")
    return project, role == MemberRole.admin.value


def _subject(row: Row) -> int | str | None:
    return CLAUDE if row.actor == "claude" else row.user_id


async def _rows(db: AsyncSession, ctx: Ctx) -> list[Row]:
    """Activity of the filtered tasks in the window, plus every task's `created` row."""
    ids = {t.id for t in ctx.tasks}
    result = await db.execute(
        select(
            ActivityLog.entity_id,
            ActivityLog.action,
            ActivityLog.actor,
            ActivityLog.actor_user_id,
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
    return [Row(*r) for r in result.all() if r[0] in ids]


def _review_columns(ctx: Ctx, review: int | None) -> set[int]:
    """The picked review column, else every column named Review on the boards in view (P3)."""
    if review is not None:
        return {analytics.review_column(ctx, review).id}
    return {
        c.id
        for c in ctx.columns.values()
        if c.name.strip().lower() == "review" and ctx.board_id in (None, c.board_id)
    }


def figures(
    ctx: Ctx, rows: list[Row], review: int | None
) -> tuple[dict[int | str | None, Figures], bool]:
    """Figures per person (user id) and for Claude, and whether there is a review column."""
    out: dict[int | str | None, Figures] = {}

    def of(subject) -> Figures:
        return out.setdefault(subject, Figures())

    def credit(row: Row, bucket: str, item: Item) -> None:
        getattr(of(_subject(row)), bucket).append(item)
        if row.actor == "claude" and row.user_id is not None:
            of(row.user_id).via_claude += 1

    by_task = {t.id: t for t in ctx.tasks}
    created = {r.task_id: r for r in rows if r.action == "created"}
    moved = {(r.task_id, r.at): r for r in rows if r.action == "moved"}
    for row in rows:
        if ctx.in_window(row.at):
            of(_subject(row)).active = True
            if row.user_id is not None:
                of(row.user_id).active = True

    # Done: whoever made the task's first done entry (in the period), as for lead time.
    for entry in analytics.lead_items(ctx):
        row = moved.get((entry.task.id, entry.at)) or created.get(entry.task.id)
        if row is not None:
            credit(row, "done", Item(entry.task, entry.at, entry.column_id))
    for task_id, row in created.items():
        task = by_task[task_id]
        if ctx.in_window(row.at):
            credit(row, "created", Item(task, row.at))
        if ctx.is_open(task):
            of(_subject(row)).open_created.append(Item(task, task.created_at))
    for row in rows:
        if row.action == "commented" and ctx.in_window(row.at):
            credit(row, "commented", Item(by_task[row.task_id], row.at))

    review_ids = _review_columns(ctx, review)
    if review_ids:
        for row in rows:
            src = row.payload.get("from")
            if row.action != "moved" or src not in review_ids or not ctx.in_window(row.at):
                continue
            dst = row.payload.get("to")
            a, b = ctx.columns[src], ctx.columns.get(dst)
            back = b is not None and b.board_id == a.board_id and b.position < a.position
            f = of(_subject(row))
            f.reviews.append(Item(by_task[row.task_id], row.at, dst, from_column=src))
            if back:
                f.sent_back += 1
            else:  # further right, another board, or a column since deleted: it moved on
                f.passed += 1
    return out, bool(review_ids)


def _median_days(values: list[float]) -> float | None:
    return analytics._days(analytics.percentile(values, 0.5))


def _row(subject, f: Figures, cycle: dict[int, object], user, reviews_known: bool):
    lead = [(i.at - i.task.created_at).total_seconds() for i in f.done]
    cyc = [(i.at - cycle[i.task.id]).total_seconds() for i in f.done if i.task.id in cycle]
    if subject == CLAUDE:
        username, display, status = "Claude", "", "active"
    else:
        username, display, status = user
    return schemas.PersonRow(
        person=str(subject),
        username=username,
        display_name=display,
        status=status,
        is_claude=subject == CLAUDE,
        done=len(f.done),
        created=len(f.created),
        commented=len(f.commented),
        reviews_passed=f.passed if reviews_known else None,
        reviews_sent_back=f.sent_back if reviews_known else None,
        lead_median_days=_median_days(lead),
        cycle_median_days=_median_days(cyc),
        open_created=len(f.open_created),
        via_claude=f.via_claude,
    )


async def _people(db: AsyncSession, ids: set[int]) -> dict[int, tuple[str, str, str]]:
    """Username, display name and status (active, disabled or removed) of these accounts."""
    users = (await db.scalars(select(User).where(User.id.in_(ids)))).all()
    members = set(
        (
            await db.scalars(
                select(ProjectMembership.user_id).where(ProjectMembership.user_id.in_(ids))
            )
        ).all()
    )

    def status(u: User) -> str:
        if u.disabled_at is None:
            return "active"
        return "disabled" if u.id in members else "removed"

    return {u.id: (u.username, u.display_name, status(u)) for u in users}


async def _setup(db, principal, project_ref, period, board, tag, tz, review):
    project, everyone = await _access(db, principal, project_ref)
    filters = analytics._filters(period, board, tag, tz)
    ctx = await analytics._context(db, principal, project.id, filters, admin=False)
    rows = await _rows(db, ctx)
    figs, reviews_known = figures(ctx, rows, review)
    return project, everyone, ctx, figs, reviews_known


async def people(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    *,
    period: int = 30,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    review: int | None = None,
) -> schemas.PeopleOut:
    """The People tab: everyone for project admins, otherwise only the caller's own row."""
    project, everyone, ctx, figs, reviews_known = await _setup(
        db, principal, project_ref, period, board, tag, tz, review
    )
    cycle = {i.task.id: i.started_at for i in analytics.cycle_items(ctx)}
    if everyone:
        members = set(
            (
                await db.scalars(
                    select(ProjectMembership.user_id).where(
                        ProjectMembership.project_id == project.id
                    )
                )
            ).all()
        )
        ids = members | {s for s, f in figs.items() if isinstance(s, int) and f.active}
    else:
        ids = {principal.user_id}
    users = await _people(db, ids)
    rows = [
        _row(uid, figs.get(uid, Figures()), cycle, users[uid], reviews_known)
        for uid in ids
        if uid in users
    ]
    rows.sort(key=lambda r: r.username)
    if everyone:
        rows.append(_row(CLAUDE, figs.get(CLAUDE, Figures()), cycle, None, reviews_known))
    col = None
    if review is not None:
        col = ctx.columns[review]
    return schemas.PeopleOut(
        project_id=ctx.project_id,
        period=ctx.filters.period,
        board=str(ctx.filters.board) if ctx.filters.board is not None else None,
        tag=ctx.filters.tag,
        tz=ctx.filters.tz,
        window_start=ctx.start,
        window_end=ctx.now,
        scope="all" if everyone else "self",
        review_column_id=col.id if col else None,
        has_review_column=reviews_known,
        columns=[
            schemas.ColumnChoice(column_id=c.id, name=c.name, board_name=c.board_name)
            for c in sorted(
                ctx.columns.values(), key=lambda c: (c.board_position, c.board_id, c.position)
            )
            if ctx.board_id in (None, c.board_id)
        ],
        rows=rows,
    )


def _person(value: str | None) -> int | str:
    if value is None:
        raise Invalid("person is required: a user id or claude")
    if value == CLAUDE:
        return CLAUDE
    try:
        return int(value)
    except ValueError as exc:
        raise Invalid(f"person must be a user id or claude, not {value!r}") from exc


async def items_for(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    kpi: str,
    *,
    person: str | None,
    period: int = 30,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    review: int | None = None,
) -> tuple[Ctx, list[Item]]:
    """The tasks behind one person's number, under the same rules as the numbers."""
    subject = _person(person)
    _, everyone, ctx, figs, _ = await _setup(
        db, principal, project_ref, period, board, tag, tz, review
    )
    if not everyone and subject != principal.user_id:
        raise Forbidden("you can see only your own numbers")
    f = figs.get(subject, Figures())
    lists = {
        "person_done": f.done,
        "person_created": f.created,
        "person_commented": f.commented,
        "person_reviews": f.reviews,
        "person_open_created": f.open_created,
    }
    return ctx, lists[kpi]
