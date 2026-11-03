import re

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import AppRole, Board, Column, Project, ProjectMembership, User
from app.services import events, permissions
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal

DEFAULT_COLUMNS = [
    ("Backlog", False),
    ("Todo", False),
    ("In Progress", False),
    ("Review", False),
    ("Done", True),
]
STEP = 1024.0


def slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") or "project"


def make_key(name: str, taken: set[str]) -> str:
    """ "Tasks Tracker" -> TT, "Portfolio" -> POR; a number is added when the prefix is taken."""
    words = re.findall(r"[A-Za-z0-9]+", name)
    base = "".join(w[0] for w in words[:4]) if len(words) > 1 else (words[0][:3] if words else "")
    base = re.sub(r"^[0-9]+", "", base.upper()).ljust(2, "X")[:8] or "PR"
    key, n = base, 1
    while key in taken:
        n += 1
        key = f"{base}{n}"
    return key


def default_columns() -> list[Column]:
    return [
        Column(name=name, position=(i + 1) * STEP, is_done=done)
        for i, (name, done) in enumerate(DEFAULT_COLUMNS)
    ]


async def annotate_roles(db: AsyncSession, principal: Principal, projects: list[Project]) -> None:
    """Set `my_role` on each project (what the person may do there), for the UI."""
    held = dict(
        (
            await db.execute(
                select(ProjectMembership.project_id, ProjectMembership.role).where(
                    ProjectMembership.user_id == principal.user_id
                )
            )
        ).all()
    )
    fallback = "auditor" if principal.app_role == AppRole.auditor.value else None
    for project in projects:
        project.my_role = held.get(project.id, fallback)


async def list_projects(
    db: AsyncSession, principal: Principal, include_archived: bool = False
) -> list[Project]:
    """The projects the person can see."""
    stmt = (
        select(Project)
        .where(permissions.visible_clause(principal, Project.id))
        .order_by(Project.name)
    )
    if not include_archived:
        stmt = stmt.where(Project.archived.is_(False))
    found = list((await db.scalars(stmt)).all())
    await annotate_roles(db, principal, found)
    return found


async def get_project(
    db: AsyncSession, principal: Principal, ref: int | str, action: str = "read"
) -> Project:
    """Resolve by numeric id or slug. A project the person cannot see does not exist for them."""
    if isinstance(ref, str) and not ref.isdigit():
        condition = Project.slug == ref
    else:
        condition = Project.id == int(ref)
    missing = f"project {ref!r} not found"
    project = await db.scalar(select(Project).where(condition))
    if project is None:
        raise NotFound(missing)
    await permissions.authorize(db, principal, project.id, action, missing=missing)
    await annotate_roles(db, principal, [project])
    return project


async def _build(db: AsyncSession, data: schemas.ProjectCreate) -> Project:
    slug = data.slug or slugify(data.name)
    if await db.scalar(select(Project.id).where(Project.slug == slug)):
        raise Invalid(f"a project with this name already exists (its address would be {slug!r})")
    taken = set((await db.scalars(select(Project.key))).all())
    if data.key and data.key in taken:
        raise Invalid(f"the key {data.key} is already used by another project")
    project = Project(
        slug=slug,
        key=data.key or make_key(data.name, taken),
        name=data.name,
        description=data.description,
        color=data.color,
        icon=data.icon,
        boards=[Board(name="Board", slug="board", position=STEP, columns=default_columns())],
    )
    db.add(project)
    await db.flush()
    return project


async def seed_first_project(db: AsyncSession) -> None:
    """The empty install's "Inbox" (a system action: nobody is acting, nobody is a member yet)."""
    project = await _build(db, schemas.ProjectCreate(name="Inbox"))
    events.record(db, "project", project.id, "created", None)
    await db.commit()


async def create_project(
    db: AsyncSession, principal: Principal, data: schemas.ProjectCreate
) -> Project:
    """Only application admins create projects, and each names its first project admin."""
    permissions.require_app_admin(principal)
    if not data.first_admin_username:
        raise Invalid("name the first project admin (first_admin_username)")
    first = await db.scalar(
        select(User).where(
            User.username == data.first_admin_username.strip().lower(), User.disabled_at.is_(None)
        )
    )
    if first is None:
        raise Invalid(f"no active user {data.first_admin_username!r}")
    project = await _build(db, data)
    db.add(ProjectMembership(project_id=project.id, user_id=first.id, role="admin"))
    events.record(db, "project", project.id, "created", principal)
    await db.commit()
    events.publish("project.created", {"id": project.id}, project.id)
    await annotate_roles(db, principal, [project])
    return project


async def update_project(
    db: AsyncSession, principal: Principal, project_id: int, data: schemas.ProjectUpdate
) -> Project:
    project = await get_project(db, principal, project_id, "administer")
    taken_by_other = (
        data.key
        and data.key != project.key
        and await db.scalar(select(Project.id).where(Project.key == data.key))
    )
    if taken_by_other:
        raise Invalid(f"the key {data.key} is already used by another project")
    changes = data.model_dump(exclude_unset=True, mode="json")
    if "settings" in changes:  # merge: changing one setting never resets the others
        changes["settings"] = {**(project.settings or {}), **changes["settings"]}
    apply_changes(project, changes)
    events.record(db, "project", project.id, "updated", principal)
    await db.commit()
    events.publish("project.updated", {"id": project.id}, project.id)
    return project


async def delete_project(db: AsyncSession, principal: Principal, project_id: int) -> None:
    project = await get_project(db, principal, project_id, "administer")
    await db.delete(project)
    events.record(db, "project", project_id, "deleted", principal)
    await db.commit()
    # Nobody can see a deleted project, so everyone hears that it went (its id only).
    events.publish("project.deleted", {"id": project_id})
