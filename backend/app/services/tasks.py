import re
from collections.abc import Sequence
from datetime import date

from sqlalchemy import func, literal_column, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import ActivityLog, Board, Column, LinkKind, Project, Task, User
from app.services import (
    boards,
    column_rules,
    dates,
    events,
    fields,
    images,
    links,
    milestones,
    permissions,
    projects,
    session_links,
)
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal

STEP = projects.STEP
DATE_KEYS = ("start_date", "due_date")


def _day(value: date | None) -> str | None:
    return value.isoformat() if value else None


async def _row(db: AsyncSession, task_id: int) -> Task:
    """A task by id with no access check: for helpers whose caller has already checked."""
    task = await db.get(Task, task_id)
    if task is None:
        raise NotFound(f"task {task_id} not found")
    return task


async def get_task(
    db: AsyncSession, principal: Principal, task_id: int, action: str = "read"
) -> Task:
    """A task by id, if the person may do `action` on its board (else it does not exist)."""
    task = await _row(db, task_id)
    board_id = await db.scalar(select(Column.board_id).where(Column.id == task.column_id))
    await permissions.authorize(
        db,
        principal,
        task.project_id,
        action,
        missing=f"task {task_id} not found",
        board_id=board_id,
    )
    return task


# "TT-012", "tt-12" and "tt012" (TT-046: without the dash when the project key ends in a letter).
KEY_RE = re.compile(r"^\s*([A-Za-z][A-Za-z0-9]*?)-?0*(\d+)\s*$")
MAX_NUMBER = 2**31 - 1  # Task.number is a 32-bit integer


def search_vector():
    """The text task search looks in: the expression of the GIN index ix_tasks_search (TT-046).
    Literal SQL, not bind parameters, so that the planner sees the indexed expression."""
    return func.to_tsvector(
        literal_column("'simple'"),
        Task.title.op("||")(literal_column("' '"))
        .op("||")(Task.description)
        .op("||")(literal_column("' '"))
        .op("||")(Task.output),
    )


def key_condition(text: str):
    """A SQL condition for "TT-012" typed as text, or None when it is not a task key."""
    found = KEY_RE.match(text)
    if not found:
        return None
    prefix, number = found.group(1).upper(), int(found.group(2))
    if number > MAX_NUMBER:
        return None
    return (Task.number == number) & Task.project_id.in_(
        select(Project.id).where(Project.key == prefix)
    )


async def resolve_id(db: AsyncSession, principal: Principal, ref: int | str) -> int:
    """A task's id from its id ("12", 12) or its key ("TT-012", "tt-12")."""
    if isinstance(ref, int) or str(ref).strip().isdigit():
        return (await get_task(db, principal, int(ref))).id
    condition = key_condition(str(ref))
    task_id = await db.scalar(select(Task.id).where(condition)) if condition is not None else None
    if task_id is not None:
        try:
            return (await get_task(db, principal, task_id)).id
        except NotFound:
            task_id = None  # a task in a project the person cannot see does not exist
    raise NotFound(f"no task {ref!r}: use a key like TT-001 or a task id")


async def get_task_annotated(db: AsyncSession, principal: Principal, task_id: int) -> Task:
    """get_task plus link_count / blocked, for responses that render link indicators."""
    task = await get_task(db, principal, task_id)
    await links.annotate(db, [task])
    return task


async def add_pull_request(db: AsyncSession, principal: Principal, task_id: int, url: str) -> Task:
    """Append a pull request link to a task (no-op if it is already there)."""
    task = await get_task(db, principal, task_id, "write")
    (clean,) = schemas.clean_urls([url])
    if clean not in task.pull_requests:
        task.pull_requests = [*task.pull_requests, clean]
        events.record(db, "task", task.id, "pull_request_added", principal, {"url": clean})
        await session_links.link_from_change(db, principal, task.id, "worked_on")
        await db.commit()
        events.publish(
            "task.updated", {"id": task.id, "project_id": task.project_id}, task.project_id
        )
    await links.annotate(db, [task])
    return task


async def _end_position(db: AsyncSession, column_id: int) -> float:
    last = await db.scalar(select(func.max(Task.position)).where(Task.column_id == column_id))
    return (last or 0) + STEP


async def _position_between(
    db: AsyncSession,
    column_id: int,
    task_id: int | None,
    after_id: int | None,
    before_id: int | None,
) -> float:
    """Fractional position so that only the moved row is written."""
    above = (await _row(db, after_id)).position if after_id else None
    below = (await _row(db, before_id)).position if before_id else None
    others = Task.column_id == column_id
    if task_id is not None:
        others = others & (Task.id != task_id)

    if above is not None and below is not None:
        return (above + below) / 2
    if above is not None:
        nxt = await db.scalar(select(func.min(Task.position)).where(others, Task.position > above))
        return above + STEP if nxt is None else (above + nxt) / 2
    if below is not None:
        prv = await db.scalar(select(func.max(Task.position)).where(others, Task.position < below))
        return below - STEP if prv is None else (prv + below) / 2
    return await _end_position(db, column_id)


async def _check_parent(
    db: AsyncSession,
    principal: Principal,
    project_id: int,
    parent_id: int,
    task: Task | None = None,
):
    """A parent is a top-level task of the same project; a task with subtasks cannot be a subtask."""
    parent = await get_task(db, principal, parent_id)
    if parent.project_id != project_id:
        raise Invalid("a subtask must be in the same project as its parent")
    if parent.parent_id is not None:
        raise Invalid("subtasks cannot have subtasks of their own")
    if task is not None:
        if parent.id == task.id:
            raise Invalid("a task cannot be its own parent")
        if await db.scalar(select(func.count()).where(Task.parent_id == task.id)):
            raise Invalid("a task with subtasks cannot become a subtask")


async def list_subtasks(
    db: AsyncSession, principal: Principal, task_id: int
) -> list[schemas.SubtaskOut]:
    await get_task(db, principal, task_id)
    rows = list(
        (
            await db.scalars(select(Task).where(Task.parent_id == task_id).order_by(Task.number))
        ).all()
    )
    await links.annotate(db, rows)
    where = await links.refs(db, {t.id for t in rows})
    return [
        schemas.SubtaskOut(
            **schemas.TaskOut.model_validate(t).model_dump(),
            column_name=where[t.id].column_name,
            board_name=where[t.id].board_name,
            board_slug=where[t.id].board_slug,
            is_done=where[t.id].is_done,
        )
        for t in rows
    ]


async def get_parent(
    db: AsyncSession, principal: Principal, task_id: int
) -> schemas.TaskRef | None:
    task = await get_task(db, principal, task_id)
    if task.parent_id is None:
        return None
    return (await links.refs(db, {task.parent_id}))[task.parent_id]


NOT_ASSIGNABLE = "this person cannot be assigned here: only editors and admins of the board can"


async def _assignee(db: AsyncSession, project_id: int, board_id: int, user_id: int) -> User:
    """The user to assign, if they may write on the board and their account is enabled (TT-041).
    One message for every refusal, so it does not tell whether an account exists."""
    user = await db.get(User, user_id)
    if (
        user is None
        or user.disabled_at is not None
        or user_id not in await permissions.writers(db, project_id, board_id)
    ):
        raise Invalid(NOT_ASSIGNABLE)
    return user


async def resolve_assignee(db: AsyncSession, principal: Principal, ref: str) -> int | None:
    """MCP's `assignee`: "" (nobody), "me", or a username. An unknown username gets the same
    answer as a person who may not be assigned."""
    ref = ref.strip().lower()
    if not ref:
        return None
    if ref == "me":
        return principal.user_id
    user_id = await db.scalar(select(User.id).where(User.username == ref))
    if user_id is None:
        raise Invalid(NOT_ASSIGNABLE)
    return user_id


def _record_assignment(db: AsyncSession, principal: Principal, task: Task) -> None:
    username = task.assignee_user.username if task.assignee_user else None
    events.record(db, "task", task.id, "assigned", principal, {"assignee": username})


def _check_dates(start: date | None, due: date | None) -> None:
    """A task cannot start after it is due (the roadmap would draw a bar of negative length)."""
    if start is not None and due is not None and start > due:
        raise Invalid(f"the start date {start} is after the due date {due}")


async def create_task(db: AsyncSession, principal: Principal, data: schemas.TaskCreate) -> Task:
    project = await projects.get_project(db, principal, data.project_id)
    dates.check(data.start_date, data.due_date)
    _check_dates(data.start_date, data.due_date)
    if data.parent_id is not None:
        await _check_parent(db, principal, project.id, data.parent_id)
    board_ref = data.board_id
    if board_ref is None and isinstance(data.column_id, int):
        # A column id already identifies its board (the lane "add task" box sends only that).
        owner = await db.get(Column, data.column_id)
        board_ref = owner.board_id if owner else None
    board = await boards.get_board_row(db, project.id, board_ref)
    await permissions.authorize(
        db,
        principal,
        project.id,
        "write",
        missing=f"project {data.project_id!r} not found",
        board_id=board.id,
    )
    column = await boards.resolve_column(db, board.id, data.column_id)
    values = fields.validate_values(await fields.list_defs(db, project.id), data.fields)
    milestone = None
    if data.milestone_id is not None:
        milestone = await milestones.for_task(db, principal, project.id, data.milestone_id)
    assignee = None
    if data.assignee_id is not None:
        assignee = await _assignee(db, project.id, board.id, data.assignee_id)
    # Hand out the next number atomically, so concurrent creates never share one.
    number = await db.scalar(
        update(Project)
        .where(Project.id == project.id)
        .values(task_counter=Project.task_counter + 1)
        .returning(Project.task_counter)
        .execution_options(synchronize_session=False)
    )
    task = Task(
        project=project,
        project_id=project.id,
        number=number,
        column_id=column.id,
        title=data.title,
        description=data.description,
        output=data.output,
        pull_requests=data.pull_requests,
        priority=data.priority.value,
        tags=data.tags,
        due_date=data.due_date,
        start_date=data.start_date,
        milestone=milestone,
        source=data.source.value,
        fields=values,
        idea_id=data.idea_id,
        parent_id=data.parent_id,
        assignee_user=assignee,
        position=await _end_position(db, column.id),
    )
    db.add(task)
    await db.flush()
    # A new task enters its column from nowhere (TT-056); a refusal rolls all of this back.
    await column_rules.check(db, principal, task, column, None)
    events.record(db, "task", task.id, "created", principal, {"title": task.title})
    if assignee is not None:
        _record_assignment(db, principal, task)
    await session_links.link_from_change(db, principal, task.id, "created")
    await db.commit()
    events.publish("task.created", {"id": task.id, "project_id": task.project_id}, task.project_id)
    return task


async def update_task(
    db: AsyncSession, principal: Principal, task_id: int, data: schemas.TaskUpdate
) -> Task:
    task = await get_task(db, principal, task_id, "write")
    changes = data.model_dump(exclude_unset=True)
    if changes.get("parent_id") is not None:
        await _check_parent(db, principal, task.project_id, changes["parent_id"], task)
    dates.check(*(changes.get(key) for key in DATE_KEYS))
    _check_dates(
        changes.get("start_date", task.start_date),
        changes.get("due_date", task.due_date),
    )
    milestone_set = False
    milestone = None
    if "milestone_id" in changes:
        wanted = changes.pop("milestone_id")
        if wanted != task.milestone_id:  # sending the same milestone again is no change
            milestone_set = True
            if wanted is not None:
                milestone = await milestones.for_task(db, principal, task.project_id, wanted)
            else:  # taking a task out of its milestone is the admin's call too
                await permissions.authorize(
                    db, principal, task.project_id, "administer",
                    missing=f"task {task_id} not found",
                )  # fmt: skip
    assigned = False
    if "assignee_id" in changes:
        wanted = changes.pop("assignee_id")
        if wanted != task.assignee_id:  # the same person again is no change
            board_id = await db.scalar(select(Column.board_id).where(Column.id == task.column_id))
            user = None
            if wanted is not None:
                user = await _assignee(db, task.project_id, board_id, wanted)
            task.assignee_user = user
            assigned = True
    before = {key: getattr(task, key) for key in changes}
    if "fields" in changes:
        # None for the whole dict means "no change"; per-key None clears that field.
        patch = changes.pop("fields") or {}
        task.fields = fields.merge_values(
            await fields.list_defs(db, task.project_id), task.fields, patch
        )
    apply_changes(task, changes)
    # The edit form sends every field, so record only the ones that really changed.
    changed = [key for key in before if getattr(task, key) != before[key]]
    values = {k: _day(getattr(task, k)) for k in DATE_KEYS if k in changed}
    if milestone_set:
        task.milestone = milestone
        changed.append("milestone")
        values["milestone"] = milestone.name if milestone else None
    if changed:
        payload = {"changed": changed}
        if values:
            payload["values"] = values  # what they became, so the history can say it
        events.record(db, "task", task.id, "updated", principal, payload)
    if assigned:
        _record_assignment(db, principal, task)
    if changed or assigned:
        await session_links.link_from_change(db, principal, task.id, "worked_on")
    await db.commit()
    events.publish("task.updated", {"id": task.id, "project_id": task.project_id}, task.project_id)
    return task


async def move_task(
    db: AsyncSession, principal: Principal, task_id: int, data: schemas.TaskMove
) -> Task:
    task = await get_task(db, principal, task_id, "write")
    column = await db.get(Column, data.column_id)
    board = await db.get(Board, column.board_id) if column else None
    if board is None or board.project_id != task.project_id:
        raise Invalid("target column does not belong to a board of the task's project")
    # Moving onto another board needs the right to write there too.
    await permissions.authorize(
        db,
        principal,
        task.project_id,
        "write",
        missing=f"task {task_id} not found",
        board_id=board.id,
    )
    for neighbour in (data.after_id, data.before_id):
        if neighbour is not None and (await _row(db, neighbour)).column_id != column.id:
            raise Invalid("neighbour task is not in the target column")
    # The board's column rules (TT-056): nobody can override them, not even an admin (D1).
    await column_rules.check(db, principal, task, column, task.column_id)

    from_column = task.column_id
    task.position = await _position_between(db, column.id, task.id, data.after_id, data.before_id)
    task.column_id = column.id
    events.record(db, "task", task.id, "moved", principal, {"from": from_column, "to": column.id})
    relation = "completed" if column.is_done else "worked_on"
    await session_links.link_from_change(db, principal, task.id, relation)
    await db.commit()
    events.publish("task.moved", {"id": task.id, "project_id": task.project_id}, task.project_id)
    return task


async def delete_task(db: AsyncSession, principal: Principal, task_id: int) -> None:
    task = await get_task(db, principal, task_id, "write")
    project_id = task.project_id
    await db.delete(task)
    events.record(db, "task", task_id, "deleted", principal, {"project_id": project_id})
    await db.commit()
    events.publish("task.deleted", {"id": task_id, "project_id": project_id}, project_id)
    await images.purge(db)  # its images go with it (TT-071); never raises


async def search_tasks(
    db: AsyncSession,
    principal: Principal,
    project_id: int | None = None,
    column_id: int | None = None,
    tag: str | None = None,
    q: str | None = None,
    limit: int = 100,
    board_id: int | None = None,
    priority: str | None = None,
    field_values: dict | None = None,
    assignee_id: int | None = None,
    unassigned: bool = False,
) -> list[Task]:
    stmt = select(Task).order_by(Task.column_id, Task.position).limit(limit)
    if project_id is not None:
        await projects.get_project(db, principal, project_id)  # not found when not visible
        stmt = stmt.where(Task.project_id == project_id)
    else:
        stmt = stmt.where(permissions.visible_clause(principal, Task.project_id))
    if board_id is not None:
        stmt = stmt.where(Task.column_id.in_(select(Column.id).where(Column.board_id == board_id)))
    if column_id is not None:
        stmt = stmt.where(Task.column_id == column_id)
    if priority:
        stmt = stmt.where(Task.priority == priority)
    if assignee_id is not None:
        stmt = stmt.where(Task.assignee_id == assignee_id)
    if unassigned:
        stmt = stmt.where(Task.assignee_id.is_(None))
    if field_values:
        stmt = stmt.where(Task.fields.contains(field_values))
    if tag:
        stmt = stmt.where(Task.tags.contains([tag]))
    if q:
        match = search_vector().op("@@")(func.websearch_to_tsquery("simple", q))
        by_key = key_condition(q)
        stmt = stmt.where(match if by_key is None else or_(match, by_key))
    found = list((await db.scalars(stmt)).all())
    await links.annotate(db, found)
    return found


async def list_activity(
    db: AsyncSession, principal: Principal, task_id: int, limit: int = 50
) -> list[schemas.ActivityOut]:
    """What happened to a task, newest first, each entry as a readable sentence."""
    await get_task(db, principal, task_id)
    rows = (
        await db.scalars(
            select(ActivityLog)
            .where(ActivityLog.entity_type == "task", ActivityLog.entity_id == task_id)
            .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
            .limit(limit)
        )
    ).all()
    return await activity_out(db, rows)


async def activity_out(db: AsyncSession, rows: Sequence[ActivityLog]) -> list[schemas.ActivityOut]:
    """Task history rows as sentences, in the order given (also Home's recent changes, TT-064)."""
    column_ids = {
        p[k] for r in rows if r.action == "moved" for p in [r.payload] for k in ("from", "to")
    }
    task_ids = {r.payload["other"] for r in rows if r.action in ("linked", "unlinked")}
    column_names = (
        dict(
            (
                await db.execute(select(Column.id, Column.name).where(Column.id.in_(column_ids)))
            ).all()
        )
        if column_ids
        else {}
    )
    titles = (
        dict((await db.execute(select(Task.id, Task.title).where(Task.id.in_(task_ids)))).all())
        if task_ids
        else {}
    )
    names = await user_names(db, {r.actor_user_id for r in rows if r.actor_user_id})
    return [
        schemas.ActivityOut(
            id=r.id,
            action=r.action,
            actor=r.actor,
            actor_name=names.get(r.actor_user_id),  # None: made before accounts existed
            summary=_summary(r, column_names, titles),
            created_at=r.created_at,
        )
        for r in rows
    ]


async def user_names(db: AsyncSession, ids: set[int]) -> dict[int, str]:
    if not ids:
        return {}
    return dict((await db.execute(select(User.id, User.username).where(User.id.in_(ids)))).all())


def _updated_sentence(payload: dict) -> str:
    """ "Set the start date to X and the due date to Y", then "edited title" for the rest."""
    values = payload.get("values", {})
    parts = []
    set_dates = []
    for key in DATE_KEYS:
        if key not in payload.get("changed", []) or key not in values:
            continue
        label = key.replace("_", " ")
        if values[key] is None:
            parts.append(f"cleared the {label}")
        else:
            set_dates.append(f"the {label} to {values[key]}")
    if set_dates:
        parts.insert(0, "set " + " and ".join(set_dates))
    if "milestone" in payload.get("changed", []):
        name = values.get("milestone")
        parts.append(f"moved to milestone “{name}”" if name else "removed from its milestone")
    other = [c.replace("_", " ") for c in payload.get("changed", []) if c not in values]
    if other:
        parts.append(f"edited {', '.join(other)}")
    if not parts:
        return "Edited the task"
    sentence = " and ".join(parts)
    return sentence[0].upper() + sentence[1:]


def _summary(row: ActivityLog, columns: dict[int, str], titles: dict[int, str]) -> str:
    payload = row.payload
    other = f"“{titles.get(payload.get('other'), 'a deleted task')}”"
    match row.action:
        case "created":
            return "Created the task"
        case "commented":
            return "Added a comment"
        case "image_added":
            return "Added an image"
        case "updated":
            return _updated_sentence(payload)
        case "moved":
            old = columns.get(payload.get("from"), "another column")
            new = columns.get(payload.get("to"), "another column")
            return f"Moved from {old} to {new}"
        case "assigned":
            name = payload.get("assignee")
            return f"Assigned to {name}" if name else "Unassigned"
        case "pull_request_added":
            return f"Added pull request {payload.get('url', '')}".strip()
        case "linked":
            kind = payload.get("kind")
            label = links.LABELS.get(LinkKind(kind), "is linked to") if kind else "is linked to"
            return f"Marked as {label} {other}" if kind else f"Linked to {other}"
        case "unlinked":
            return f"Removed the link with {other}"
        case _:
            return row.action.replace("_", " ").capitalize()
