"""The canvas of a project: sticky notes and the groups they sit in.

One canvas per project, shared by every member. Admins and editors change it, reviewers read
and comment, auditors read. Every check is made here, in the service. A change is a patch of
only the fields sent, so two people changing different things do not collide, and for the same
field the last save wins (REQ-TT-011-25).
"""

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Comment, Idea, Note, NoteGroup, Project, Source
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
    for n in found:
        n.comment_count = counts.get(n.id, 0)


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
    made = Note(project_id=project.id, author=principal.actor, **data.model_dump())
    db.add(made)
    await db.flush()
    events.record(db, "note", made.id, "created", principal, {"project_id": project.id})
    await db.commit()
    _publish("note.created", project.id, note_id=made.id)
    made.comment_count = 0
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
