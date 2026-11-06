"""Typed links between tasks of one project.

A relationship is stored once, as `source -> target` with a canonical type. The API speaks in
perspective kinds ("blocked_by"), which map to a stored type plus whether source and target swap.
"""

from collections.abc import Sequence

from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, LinkKind, LinkType, Project, Task, TaskLink
from app.services import events, permissions, projects
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal


def tasks_key_condition(text: str):
    # Imported late: services.tasks imports this module.
    from app.services.tasks import key_condition

    return key_condition(text)


# kind -> (stored type, True when the current task is the *target* of the stored row)
KINDS: dict[LinkKind, tuple[LinkType, bool]] = {
    LinkKind.relates_to: (LinkType.relates_to, False),
    LinkKind.blocks: (LinkType.blocks, False),
    LinkKind.blocked_by: (LinkType.blocks, True),
    LinkKind.causes: (LinkType.causes, False),
    LinkKind.caused_by: (LinkType.causes, True),
    LinkKind.duplicates: (LinkType.duplicates, False),
    LinkKind.duplicated_by: (LinkType.duplicates, True),
    LinkKind.follows_up: (LinkType.follows_up, False),
    LinkKind.followed_up_by: (LinkType.follows_up, True),
}
LABELS: dict[LinkKind, str] = {
    LinkKind.relates_to: "relates to",
    LinkKind.blocks: "blocks",
    LinkKind.blocked_by: "is blocked by",
    LinkKind.causes: "causes",
    LinkKind.caused_by: "is caused by",
    LinkKind.duplicates: "duplicates",
    LinkKind.duplicated_by: "is duplicated by",
    LinkKind.follows_up: "follows up",
    LinkKind.followed_up_by: "is followed up by",
}


def kind_from(link: TaskLink, task_id: int) -> LinkKind:
    """The link's kind as seen from `task_id`."""
    as_target = link.target_id == task_id and link.type != LinkType.relates_to.value
    for kind, (stored, swapped) in KINDS.items():
        if stored.value == link.type and swapped == as_target:
            return kind
    raise Invalid(f"unknown link type {link.type!r}")


async def _task(db: AsyncSession, principal: Principal, task_id: int, action: str = "read") -> Task:
    # Imported late: services.tasks imports this module.
    from app.services.tasks import get_task

    return await get_task(db, principal, task_id, action)


async def refs(db: AsyncSession, task_ids: set[int]) -> dict[int, schemas.TaskRef]:
    rows = await db.execute(
        select(
            Task.id,
            Task.title,
            Column.name,
            Column.is_done,
            Board.name,
            Board.slug,
            Project.key,
            Task.number,
        )
        .join(Project, Project.id == Task.project_id)
        .join(Column, Column.id == Task.column_id)
        .join(Board, Board.id == Column.board_id)
        .where(Task.id.in_(task_ids))
    )
    return {
        i: schemas.TaskRef(
            id=i,
            key=f"{key}-{number:03d}",
            title=title,
            column_name=col,
            is_done=done,
            board_name=board,
            board_slug=slug,
        )
        for i, title, col, done, board, slug, key, number in rows
    }


async def _out(
    db: AsyncSession, links: Sequence[TaskLink], task_id: int
) -> list[schemas.TaskLinkOut]:
    others = {link.target_id if link.source_id == task_id else link.source_id for link in links}
    found = await refs(db, others)
    out = []
    for link in links:
        other_id = link.target_id if link.source_id == task_id else link.source_id
        kind = kind_from(link, task_id)
        out.append(
            schemas.TaskLinkOut(id=link.id, kind=kind, label=LABELS[kind], other=found[other_id])
        )
    return out


async def search_refs(
    db: AsyncSession,
    principal: Principal,
    project_id: int,
    q: str = "",
    exclude: int | None = None,
    limit: int = 12,
) -> list[schemas.TaskRef]:
    """Tasks of a project whose title contains `q` (newest first), for the link picker."""
    await projects.get_project(db, principal, project_id)
    stmt = (
        select(Task.id)
        .where(Task.project_id == project_id)
        .order_by(Task.updated_at.desc(), Task.id.desc())
        .limit(limit)
    )
    if q.strip():
        by_title = Task.title.icontains(q.strip(), autoescape=True)
        by_key = tasks_key_condition(q)
        stmt = stmt.where(by_title if by_key is None else (by_title | by_key))
    if exclude is not None:
        stmt = stmt.where(Task.id != exclude)
    ids = list((await db.scalars(stmt)).all())
    found = await refs(db, set(ids))
    return [found[i] for i in ids]


async def list_links(
    db: AsyncSession, principal: Principal, task_id: int
) -> list[schemas.TaskLinkOut]:
    await _task(db, principal, task_id)
    stmt = (
        select(TaskLink)
        .where(or_(TaskLink.source_id == task_id, TaskLink.target_id == task_id))
        .order_by(TaskLink.id)
    )
    return await _out(db, (await db.scalars(stmt)).all(), task_id)


async def add_link(
    db: AsyncSession, principal: Principal, task_id: int, data: schemas.LinkCreate
) -> schemas.TaskLinkOut:
    task = await _task(db, principal, task_id, "write")
    other = await _task(db, principal, data.other_id, "write")
    if task.id == other.id:
        raise Invalid("a task cannot be linked to itself")
    if task.project_id != other.project_id:
        raise Invalid("tasks can only be linked within the same project")

    stored, swapped = KINDS[data.kind]
    source, target = (other, task) if swapped else (task, other)
    if stored == LinkType.relates_to and source.id > target.id:
        source, target = target, source  # symmetric: one canonical row per pair

    same_type = await db.scalars(
        select(TaskLink).where(
            TaskLink.type == stored.value,
            or_(
                (TaskLink.source_id == source.id) & (TaskLink.target_id == target.id),
                (TaskLink.source_id == target.id) & (TaskLink.target_id == source.id),
            ),
        )
    )
    for row in same_type:
        if row.source_id == source.id:
            raise Invalid(f"“{task.title}” is already linked to “{other.title}” this way")
        raise Invalid(
            f"“{other.title}” is already linked to “{task.title}” the other way round; "
            "remove that link first"
        )

    link = TaskLink(source_id=source.id, target_id=target.id, type=stored.value)
    db.add(link)
    await db.flush()
    # Both tasks remember it, each in its own wording ("blocks" here, "is blocked by" there).
    events.record(
        db, "task", task.id, "linked", principal, {"other": other.id, "kind": data.kind.value}
    )
    events.record(
        db,
        "task",
        other.id,
        "linked",
        principal,
        {"other": task.id, "kind": kind_from(link, other.id).value},
    )
    await db.commit()
    events.publish(
        "link.created",
        {"task_id": task.id, "other_id": other.id, "project_id": task.project_id},
        task.project_id,
    )
    return (await _out(db, [link], task.id))[0]


async def remove_link(db: AsyncSession, principal: Principal, link_id: int) -> None:
    link = await db.get(TaskLink, link_id)
    if link is None:
        raise NotFound(f"link {link_id} not found")
    try:
        project_id = (await _task(db, principal, link.source_id, "write")).project_id
    except NotFound:
        raise NotFound(f"link {link_id} not found") from None
    ids = (link.source_id, link.target_id)
    await db.delete(link)
    events.record(db, "task", ids[0], "unlinked", principal, {"other": ids[1]})
    events.record(db, "task", ids[1], "unlinked", principal, {"other": ids[0]})
    await db.commit()
    events.publish("link.deleted", {"id": link_id, "project_id": project_id}, project_id)


async def remove_between(
    db: AsyncSession,
    principal: Principal,
    task_id: int,
    other_id: int,
    kind: LinkKind | None = None,
) -> int:
    """Remove the link(s) between two tasks, optionally only one kind. Returns how many."""
    task = await _task(db, principal, task_id, "write")
    await _task(db, principal, other_id, "write")
    stmt = select(TaskLink).where(
        or_(
            (TaskLink.source_id == task_id) & (TaskLink.target_id == other_id),
            (TaskLink.source_id == other_id) & (TaskLink.target_id == task_id),
        )
    )
    links = [
        link
        for link in (await db.scalars(stmt)).all()
        if kind is None or kind_from(link, task_id) == kind
    ]
    if not links:
        raise NotFound("those tasks are not linked" + (f" as {kind.value!r}" if kind else ""))
    await db.execute(delete(TaskLink).where(TaskLink.id.in_([link.id for link in links])))
    events.record(db, "task", task_id, "unlinked", principal, {"other": other_id})
    events.record(db, "task", other_id, "unlinked", principal, {"other": task_id})
    await db.commit()
    events.publish(
        "link.deleted",
        {"task_id": task_id, "other_id": other_id, "project_id": task.project_id},
        task.project_id,
    )
    return len(links)


async def annotate(db: AsyncSession, tasks: Sequence[Task]) -> None:
    """Set link_count, blocked and the subtask counts on each task (read by TaskOut), in few queries."""
    ids = {t.id for t in tasks}
    if not ids:
        return
    rows = (
        await db.execute(
            select(TaskLink.source_id, TaskLink.target_id, TaskLink.type).where(
                or_(TaskLink.source_id.in_(ids), TaskLink.target_id.in_(ids))
            )
        )
    ).all()
    counts: dict[int, int] = {}
    for source, target, _ in rows:
        for end in (source, target):
            if end in ids:
                counts[end] = counts.get(end, 0) + 1
    blockers = {s for s, t, kind in rows if kind == LinkType.blocks.value and t in ids}
    open_blockers = set()
    if blockers:
        open_blockers = set(
            await db.scalars(
                select(Task.id)
                .join(Column, Column.id == Task.column_id)
                .where(Task.id.in_(blockers), Column.is_done.is_(False))
            )
        )
    blocked = {t for s, t, kind in rows if kind == LinkType.blocks.value and s in open_blockers}
    # Subtask progress rides along: the same callers need both for their cards.
    progress = {
        parent: (total, done)
        for parent, total, done in (
            await db.execute(
                select(Task.parent_id, func.count(), func.count().filter(Column.is_done.is_(True)))
                .join(Column, Column.id == Task.column_id)
                .where(Task.parent_id.in_(ids))
                .group_by(Task.parent_id)
            )
        ).all()
    }
    parent_ids = {t.parent_id for t in tasks if t.parent_id is not None}
    numbers = (
        dict((await db.execute(select(Task.id, Task.number).where(Task.id.in_(parent_ids)))).all())
        if parent_ids
        else {}
    )
    # Whether each assignee can still see their task (TT-041: they stay assigned, flagged).
    assigned = {(t.project_id, t.assignee_id) for t in tasks if t.assignee_id is not None}
    seeing = await permissions.who_can_see(db, assigned)
    for task in tasks:
        if task.assignee_id is not None:
            task.assignee_access = (task.project_id, task.assignee_id) in seeing
        if task.parent_id is not None:
            task.parent_key = f"{task.project.key}-{numbers[task.parent_id]:03d}"
        task.link_count = counts.get(task.id, 0)
        task.blocked = task.id in blocked
        task.subtask_count, task.subtasks_done = progress.get(task.id, (0, 0))
