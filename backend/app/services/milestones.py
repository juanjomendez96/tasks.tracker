"""Milestones of a project: a name, a target date and the tasks that belong to it.

Everything here is for project admins (REQ-TT-010-23); everyone who can read a task still sees
its milestone, because the task carries it.
"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Milestone, Project
from app.services import dates, events, permissions, projects
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal


async def _admin_of(db: AsyncSession, principal: Principal, project: Project) -> Project:
    await permissions.authorize(
        db, principal, project.id, "administer", missing=f"project {project.id} not found"
    )
    return project


async def project_for_admin(db: AsyncSession, principal: Principal, ref: int | str) -> Project:
    """The project, if the person is one of its admins (404 when they cannot see it at all)."""
    return await _admin_of(db, principal, await projects.get_project(db, principal, ref))


async def get_milestone(db: AsyncSession, principal: Principal, milestone_id: int) -> Milestone:
    missing = f"milestone {milestone_id} not found"
    found = await db.get(Milestone, milestone_id)
    if found is None:
        raise NotFound(missing)
    await permissions.authorize(db, principal, found.project_id, "administer", missing=missing)
    return found


async def list_milestones(
    db: AsyncSession, principal: Principal, project_ref: int | str
) -> list[Milestone]:
    project = await project_for_admin(db, principal, project_ref)
    return await _for_project(db, project.id)


async def _for_project(db: AsyncSession, project_id: int) -> list[Milestone]:
    stmt = select(Milestone).where(Milestone.project_id == project_id)
    return list((await db.scalars(stmt.order_by(Milestone.target_date, Milestone.id))).all())


async def create_milestone(
    db: AsyncSession, principal: Principal, project_ref: int | str, data: schemas.MilestoneIn
) -> Milestone:
    project = await project_for_admin(db, principal, project_ref)
    dates.check(data.target_date)
    made = Milestone(
        project_id=project.id,
        name=data.name,
        target_date=data.target_date,
        description=data.description,
    )
    db.add(made)
    await db.flush()
    events.record(
        db,
        "milestone",
        made.id,
        "created",
        principal,
        {"project_id": project.id, "name": made.name},
    )
    await db.commit()
    events.publish("milestone.created", {"id": made.id, "project_id": project.id}, project.id)
    return made


async def update_milestone(
    db: AsyncSession, principal: Principal, milestone_id: int, data: schemas.MilestoneUpdate
) -> Milestone:
    found = await get_milestone(db, principal, milestone_id)
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    dates.check(changes.get("target_date"))
    before = {key: getattr(found, key) for key in changes}
    apply_changes(found, changes)
    changed = [key for key in before if getattr(found, key) != before[key]]
    if changed:
        payload = {"project_id": found.project_id, "name": found.name, "changed": changed}
        events.record(db, "milestone", found.id, "updated", principal, payload)
    await db.commit()
    events.publish(
        "milestone.updated", {"id": found.id, "project_id": found.project_id}, found.project_id
    )
    return found


async def delete_milestone(db: AsyncSession, principal: Principal, milestone_id: int) -> None:
    """The tasks stay: the database sets their milestone to null."""
    found = await get_milestone(db, principal, milestone_id)
    project_id, name = found.project_id, found.name
    await db.delete(found)
    events.record(
        db,
        "milestone",
        milestone_id,
        "deleted",
        principal,
        {"project_id": project_id, "name": name},
    )
    await db.commit()
    events.publish("milestone.deleted", {"id": milestone_id, "project_id": project_id}, project_id)


async def resolve(
    db: AsyncSession, principal: Principal, project_id: int, ref: int | str
) -> Milestone:
    """A milestone of the project by id or by its name (which must match exactly one)."""
    await permissions.authorize(
        db, principal, project_id, "administer", missing=f"project {project_id} not found"
    )
    candidates = await _for_project(db, project_id)
    if isinstance(ref, int) or str(ref).strip().isdigit():
        found = [m for m in candidates if m.id == int(ref)]
    else:
        found = [m for m in candidates if m.name == str(ref).strip()]
    if not found:
        raise Invalid(f"no milestone called {ref!r} in this project")
    if len(found) > 1:
        raise Invalid(f"more than one milestone is called {ref!r}: use its id")
    return found[0]


async def for_task(
    db: AsyncSession, principal: Principal, project_id: int, milestone_id: int
) -> Milestone:
    """The milestone to put a task in: project admins only (REQ-TT-010-08), and it must belong
    to the task's project (REQ-TT-010-06)."""
    await permissions.authorize(
        db, principal, project_id, "administer", missing=f"project {project_id} not found"
    )
    found = await db.get(Milestone, milestone_id)
    if found is None or found.project_id != project_id:
        raise Invalid(f"milestone {milestone_id} does not belong to this project")
    return found
