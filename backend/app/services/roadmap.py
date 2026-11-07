"""The roadmap of a project: dated tasks by board lane, what blocks what, milestones, work with no
date yet and the ideas waiting behind it. Read only, for project admins.

One function builds it for the REST route and the MCP tool, with a fixed number of queries: the
project's boards, columns, tasks, blocking links, ideas and milestones are loaded once and sorted
in Python, so 10 tasks and 500 tasks cost the same number of round trips.
"""

from dataclasses import dataclass
from datetime import UTC, date, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Idea, IdeaStatus, Milestone, Task, TaskLink
from app.services import boards, clock, milestones
from app.services.errors import Invalid
from app.services.principal import Principal

DEFAULT_MONTHS = 6
MAX_MONTHS = 24
PRIORITY_ORDER = {"urgent": 0, "high": 1, "medium": 2, "low": 3}
OPEN_IDEAS = (IdeaStatus.new.value, IdeaStatus.exploring.value)


@dataclass
class Row:
    """A task as the roadmap needs it."""

    task: Task
    board: Board
    column: Column

    @property
    def done(self) -> bool:
        return self.column.is_done


def _add_months(day: date, months: int) -> date:
    index = day.year * 12 + day.month - 1 + months
    year, month = divmod(index, 12)
    return date(year, month + 1, 1)


def window_for(today: date, months: int) -> schemas.RoadmapWindow:
    """From the first day of last month, `months` months long."""
    start = _add_months(today.replace(day=1), -1)
    end = _add_months(start, months) - timedelta(days=1)
    return schemas.RoadmapWindow(start=start, end=end)


def _created_day(task: Task) -> date:
    return task.created_at.astimezone(UTC).date()


def _bar_dates(task: Task) -> tuple[date, date]:
    """Start and end of a bar: the start date (else the creation date), never after the due date."""
    end = task.due_date
    return min(task.start_date or _created_day(task), end), end


def _ref(row: Row, key: str) -> schemas.TaskRef:
    return schemas.TaskRef(
        id=row.task.id,
        key=key,
        title=row.task.title,
        column_name=row.column.name,
        board_name=row.board.name,
        board_slug=row.board.slug,
        is_done=row.done,
    )


def _order(row: Row):
    return (row.board.position, row.column.position, row.task.position, row.task.id)


def _by_start(row: Row):
    """A bar's place in its lane (TT-060): the start it is drawn from, then the due date, then the
    board order. Only for tasks with a due date (those that get a bar)."""
    return (*_bar_dates(row.task), *_order(row))


def _lane_rows(lane: list[schemas.RoadmapBar]) -> list[schemas.RoadmapBar]:
    """Bars in order (by start, TT-060), each subtask directly under its parent when the parent is
    in the lane; a parent's subtasks keep that order among themselves."""
    parents = {bar.task.id for bar in lane}
    children: dict[int, list[schemas.RoadmapBar]] = {}
    for bar in lane:
        if bar.parent_id in parents:
            children.setdefault(bar.parent_id, []).append(bar)
    ordered = []
    for bar in lane:
        if bar.parent_id in parents:
            continue
        ordered.append(bar)
        ordered.extend(children.get(bar.task.id, []))
    for index, bar in enumerate(ordered):
        bar.row = index
    return ordered


def _milestone_test(milestone: str | None):
    """Which tasks a `milestone` filter keeps: a milestone id, or "none" for tasks without one."""
    if milestone is None:
        return lambda task: True
    if milestone == "none":
        return lambda task: task.milestone_id is None
    if not milestone.isdigit():
        raise Invalid(f'milestone must be a milestone id or "none", not {milestone!r}')
    wanted = int(milestone)
    return lambda task: task.milestone_id == wanted


async def build_roadmap(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    board: int | str | None = None,
    months: int = DEFAULT_MONTHS,
    tag: str | None = None,
    milestone: str | None = None,
) -> schemas.RoadmapOut:
    project = await milestones.project_for_admin(db, principal, project_ref)
    if not 1 <= months <= MAX_MONTHS:
        raise Invalid(f"months must be from 1 to {MAX_MONTHS}, not {months}")
    in_milestone = _milestone_test(milestone)
    only_board = (
        (await boards.get_board_row(db, project.id, board)).id if board is not None else None
    )
    today = clock.now().astimezone(UTC).date()
    window = window_for(today, months)

    lanes = list(
        (
            await db.scalars(
                select(Board).where(Board.project_id == project.id).order_by(Board.position)
            )
        ).all()
    )
    by_board = {b.id: b for b in lanes}
    columns = {
        c.id: c
        for c in (await db.scalars(select(Column).where(Column.board_id.in_(list(by_board))))).all()
    }
    rank = {
        c.id: i
        for board_id in by_board
        for i, c in enumerate(
            sorted(
                (c for c in columns.values() if c.board_id == board_id), key=lambda c: c.position
            )
        )
    }
    rows = [
        Row(t, by_board[columns[t.column_id].board_id], columns[t.column_id])
        for t in (await db.scalars(select(Task).where(Task.project_id == project.id))).all()
    ]
    blocks = (
        await db.execute(
            select(TaskLink.source_id, TaskLink.target_id)
            .join(Task, Task.id == TaskLink.source_id)
            .where(Task.project_id == project.id, TaskLink.type == "blocks")
        )
    ).all()
    idea_rows = list(
        (
            await db.scalars(
                select(Idea).where(Idea.project_id == project.id, Idea.status.in_(OPEN_IDEAS))
            )
        ).all()
    )
    project_milestones = list(
        (
            await db.scalars(
                select(Milestone)
                .where(Milestone.project_id == project.id)
                .order_by(Milestone.target_date, Milestone.id)
            )
        ).all()
    )

    shown = [
        r
        for r in rows
        if (only_board is None or r.board.id == only_board)
        and (tag is None or tag in r.task.tags)
        and in_milestone(r.task)
    ]
    keys = {r.task.id: f"{project.key}-{r.task.number:03d}" for r in rows}

    by_lane: dict[int, list[schemas.RoadmapBar]] = {b.id: [] for b in lanes}
    on_roadmap: dict[int, schemas.RoadmapBar] = {}
    for r in sorted((r for r in shown if r.task.due_date is not None), key=_by_start):
        start, end = _bar_dates(r.task)
        if end < window.start or start > window.end:
            continue
        bar = schemas.RoadmapBar(
            task=_ref(r, keys[r.task.id]),
            priority=r.task.priority,
            start=start,
            end=end,
            row=0,
            done=r.done,
            overdue=not r.done and end < today,
            conflict=False,
            parent_id=r.task.parent_id,
            milestone_id=r.task.milestone_id,
            status_color=r.column.color,
            status_rank=rank[r.column.id],
        )
        by_lane[r.board.id].append(bar)
        on_roadmap[r.task.id] = bar

    dependencies = []
    for blocker_id, blocked_id in blocks:
        blocker, blocked = on_roadmap.get(blocker_id), on_roadmap.get(blocked_id)
        if blocker is None or blocked is None:
            continue
        clash = not (blocker.done or blocked.done) and blocker.end > blocked.start
        dependencies.append(
            schemas.RoadmapDependency(from_id=blocker_id, to_id=blocked_id, conflict=clash)
        )
        if clash:
            blocked.conflict = True

    unscheduled = [
        schemas.RoadmapUnscheduled(
            task=_ref(r, keys[r.task.id]), priority=r.task.priority, start_date=r.task.start_date
        )
        for r in sorted(
            (r for r in shown if r.task.due_date is None and not r.done),
            key=lambda r: (PRIORITY_ORDER.get(r.task.priority, 9), *_order(r)),
        )
    ]
    ideas = sorted(
        (i for i in idea_rows if tag is None or tag in i.tags),
        key=lambda i: (
            i.impact is None,
            -(i.impact or 0),
            i.effort is None,
            i.effort or 0,
            i.id,
        ),
    )

    totals: dict[int, list[int]] = {}
    for r in rows:
        if r.task.milestone_id is not None:
            done, total = totals.setdefault(r.task.milestone_id, [0, 0])
            totals[r.task.milestone_id] = [done + r.done, total + 1]
    progress = []
    for m in project_milestones:
        done, total = totals.get(m.id, [0, 0])
        progress.append(
            schemas.RoadmapMilestone(
                **schemas.MilestoneOut.model_validate(m).model_dump(),
                done=done,
                total=total,
                late=m.target_date < today and done < total,
            )
        )

    return schemas.RoadmapOut(
        today=today,
        window=window,
        lanes=[
            schemas.RoadmapLane(
                board=schemas.RoadmapLaneBoard(slug=b.slug, name=b.name, color=b.color),
                rows=_lane_rows(by_lane[b.id]),
            )
            for b in lanes
            if only_board in (None, b.id)
        ],
        dependencies=dependencies,
        unscheduled=unscheduled,
        later=[schemas.RoadmapIdea.model_validate(i) for i in ideas],
        milestones=progress,
    )
