"""The canvas of a project: sticky notes and the groups they sit in.

One canvas per project, shared by every member. Admins and editors change it, reviewers read
and comment, auditors read. Every check is made here, in the service. A change is a patch of
only the fields sent, so two people changing different things do not collide, and for the same
field the last save wins (REQ-TT-011-25).
"""

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Comment, Idea, Note, NoteGroup, Project, Source, Task
from app.services import boards, events, ideas, permissions, projects, tasks
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal

COORDINATE_LIMIT = 100000


async def _project(
    db: AsyncSession, principal: Principal, ref: int | str, action: str = "read"
) -> Project:
    """A project the person may use for `action` (404 when they cannot see it at all)."""
    return await projects.get_project(db, principal, ref, action)


async def get_note(
    db: AsyncSession, principal: Principal, note_id: int, action: str = "read"
) -> Note:
    missing = f"note {note_id} not found"
    found = await db.get(Note, note_id)
    if found is None:
        raise NotFound(missing)
    await permissions.authorize(db, principal, found.project_id, action, missing=missing)
    await annotate(db, [found])
    return found


async def get_group(
    db: AsyncSession, principal: Principal, group_id: int, action: str = "read"
) -> NoteGroup:
    missing = f"group {group_id} not found"
    found = await db.get(NoteGroup, group_id)
    if found is None:
        raise NotFound(missing)
    await permissions.authorize(db, principal, found.project_id, action, missing=missing)
    return found


async def annotate(db: AsyncSession, found: list[Note]) -> None:
    """Set the comment count the canvas shows on each note."""
    counts = {}
    if found:
        rows = await db.execute(
            select(Comment.note_id, func.count(Comment.id))
            .where(Comment.note_id.in_([n.id for n in found]))
            .group_by(Comment.note_id)
        )
        counts = dict(rows.all())
    task_ids = [n.became_task_id for n in found if n.became_task_id]
    board_of = {}
    if task_ids:
        rows = await db.execute(
            select(Task.id, Board.slug)
            .join(Column, Column.id == Task.column_id)
            .join(Board, Board.id == Column.board_id)
            .where(Task.id.in_(task_ids))
        )
        board_of = dict(rows.all())
    names = await tasks.user_names(db, {n.author_user_id for n in found if n.author_user_id})
    for n in found:
        n.comment_count = counts.get(n.id, 0)
        n.became_task_board = board_of.get(n.became_task_id)
        n.author_name = names.get(n.author_user_id)


async def list_canvas(
    db: AsyncSession, principal: Principal, project_ref: int | str
) -> schemas.CanvasOut:
    project = await _project(db, principal, project_ref)
    found = list(
        (
            await db.scalars(select(Note).where(Note.project_id == project.id).order_by(Note.id))
        ).all()
    )
    groups = list(
        (
            await db.scalars(
                select(NoteGroup).where(NoteGroup.project_id == project.id).order_by(NoteGroup.id)
            )
        ).all()
    )
    await annotate(db, found)
    return schemas.CanvasOut(
        notes=[schemas.NoteOut.model_validate(n) for n in found],
        groups=[schemas.NoteGroupOut.model_validate(g) for g in groups],
    )


async def _check_group(db: AsyncSession, project_id: int, group_id: int | None) -> None:
    if group_id is None:
        return
    group = await db.get(NoteGroup, group_id)
    if group is None or group.project_id != project_id:
        raise Invalid(f"group {group_id} does not belong to this project")


async def free_slot(db: AsyncSession, project_id: int) -> tuple[float, float]:
    """Where Claude's next note goes: below everything that is already on the canvas."""
    bottom = await db.scalar(
        select(func.max(Note.y + Note.height)).where(Note.project_id == project_id)
    )
    return (0.0, float(bottom) + 20.0 if bottom is not None else 0.0)


async def create_note(
    db: AsyncSession, principal: Principal, project_ref: int | str, data: schemas.NoteCreate
) -> Note:
    project = await _project(db, principal, project_ref, "write")
    await _check_group(db, project.id, data.group_id)
    made = Note(
        project_id=project.id,
        author=principal.actor,
        author_user_id=principal.user_id,
        **data.model_dump(),
    )
    db.add(made)
    await db.flush()
    events.record(db, "note", made.id, "created", principal, {"project_id": project.id})
    await db.commit()
    _publish("note.created", project.id, note_id=made.id)
    await annotate(db, [made])
    return made


async def update_note(
    db: AsyncSession, principal: Principal, note_id: int, data: schemas.NotePatch
) -> Note:
    found = await get_note(db, principal, note_id, "write")
    changes = data.model_dump(exclude_unset=True)
    if "group_id" in changes:
        await _check_group(db, found.project_id, changes["group_id"])
    changed = [key for key, value in changes.items() if getattr(found, key) != value]
    if changed:
        apply_changes(found, {key: changes[key] for key in changed})
        payload = {"project_id": found.project_id, "changed": changed}
        events.record(db, "note", found.id, "updated", principal, payload)
    await db.commit()
    if changed:
        _publish("note.updated", found.project_id, note_id=found.id)
    await db.refresh(found)
    return found


async def delete_note(db: AsyncSession, principal: Principal, note_id: int) -> None:
    """The note and its comments go; an idea or task it became stays."""
    found = await get_note(db, principal, note_id, "write")
    project_id = found.project_id
    await db.delete(found)
    events.record(db, "note", note_id, "deleted", principal, {"project_id": project_id})
    await db.commit()
    _publish("note.deleted", project_id, note_id=note_id)


def _publish(event: str, project_id: int, **ids: int) -> None:
    events.publish(event, {"project_id": project_id, **ids}, project_id)


async def create_group(
    db: AsyncSession, principal: Principal, project_ref: int | str, data: schemas.NoteGroupCreate
) -> NoteGroup:
    project = await _project(db, principal, project_ref, "write")
    made = NoteGroup(project_id=project.id, **data.model_dump())
    db.add(made)
    await db.flush()
    events.record(db, "note_group", made.id, "created", principal, {"project_id": project.id})
    await db.commit()
    _publish("note_group.created", project.id, group_id=made.id)
    return made


async def update_group(
    db: AsyncSession, principal: Principal, group_id: int, data: schemas.NoteGroupPatch
) -> NoteGroup:
    """Moving a group moves its notes by the same distance, in this one transaction."""
    found = await get_group(db, principal, group_id, "write")
    changes = data.model_dump(exclude_unset=True)
    changed = [key for key, value in changes.items() if getattr(found, key) != value]
    payload: dict = {"project_id": found.project_id, "changed": changed}
    dx = changes["x"] - found.x if "x" in changed else 0.0
    dy = changes["y"] - found.y if "y" in changed else 0.0
    if dx or dy:
        members = (Note.group_id == found.id,)
        low_x, high_x, low_y, high_y, count = (
            await db.execute(
                select(
                    func.min(Note.x),
                    func.max(Note.x),
                    func.min(Note.y),
                    func.max(Note.y),
                    func.count(),
                ).where(*members)
            )
        ).one()
        if count and not (
            -COORDINATE_LIMIT <= low_x + dx
            and high_x + dx <= COORDINATE_LIMIT
            and -COORDINATE_LIMIT <= low_y + dy
            and high_y + dy <= COORDINATE_LIMIT
        ):
            raise Invalid("this move would push a note off the canvas; nothing was moved")
        await db.execute(
            update(Note)
            .where(*members)
            .values(x=Note.x + dx, y=Note.y + dy)
            .execution_options(synchronize_session=False)
        )
        payload["notes_moved"] = count
    if changed:
        apply_changes(found, {key: changes[key] for key in changed})
        events.record(db, "note_group", found.id, "updated", principal, payload)
    await db.commit()
    if changed:
        _publish("note_group.updated", found.project_id, group_id=found.id)
    await db.refresh(found)
    return found


async def delete_group(db: AsyncSession, principal: Principal, group_id: int) -> None:
    """Its notes stay where they are, without a group (the database clears their group_id)."""
    found = await get_group(db, principal, group_id, "write")
    project_id = found.project_id
    count = await db.scalar(select(func.count()).where(Note.group_id == found.id))
    await db.delete(found)
    payload = {"project_id": project_id, "notes_ungrouped": count}
    events.record(db, "note_group", group_id, "deleted", principal, payload)
    await db.commit()
    _publish("note_group.deleted", project_id, group_id=group_id)


def _first_line(text: str) -> str:
    """The first line that has something on it (a note is never empty, so there is one)."""
    return next(line.strip() for line in text.splitlines() if line.strip())


async def to_idea(
    db: AsyncSession, principal: Principal, note_id: int, data: schemas.ConvertIdeaIn
) -> Idea:
    """Make an idea in the note's project; the note stays and links to it."""
    found = await get_note(db, principal, note_id, "write")
    idea = await ideas.create_idea(
        db,
        principal,
        schemas.IdeaCreate(
            project_id=found.project_id,
            title=data.title or _first_line(found.text)[:300],
            problem=found.text if data.problem is None else data.problem,
        ),
    )
    found.became_idea_id = idea.id
    events.record(db, "note", found.id, "made_idea", principal, _converted(found, idea_id=idea.id))
    await db.commit()
    _publish("note.updated", found.project_id, note_id=found.id)
    return idea


async def to_task(
    db: AsyncSession, principal: Principal, note_id: int, data: schemas.ConvertTaskIn
) -> Task:
    """Make a task on a board of the note's project (first column unless one is given)."""
    found = await get_note(db, principal, note_id, "write")
    try:
        board = await boards.get_board_row(db, found.project_id, data.board)
    except NotFound:
        raise Invalid(f"board {data.board!r} does not belong to this project") from None
    column = await boards.resolve_column(db, board.id, data.column)
    task = await tasks.create_task(
        db,
        principal,
        schemas.TaskCreate(
            project_id=found.project_id,
            board_id=board.id,
            column_id=column.id,
            title=data.title or _first_line(found.text)[:300],
            description=found.text,
            source=Source.mcp if principal.actor == "claude" else Source.ui,
        ),
    )
    found.became_task_id = task.id
    events.record(db, "note", found.id, "made_task", principal, _converted(found, task_id=task.id))
    await db.commit()
    _publish("note.updated", found.project_id, note_id=found.id)
    return task


def _converted(found: Note, **made: int) -> dict:
    return {"project_id": found.project_id, **made}
