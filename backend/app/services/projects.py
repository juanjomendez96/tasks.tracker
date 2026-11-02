import re

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Project
from app.services import events
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound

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


async def list_projects(db: AsyncSession, include_archived: bool = False) -> list[Project]:
    stmt = select(Project).order_by(Project.name)
    if not include_archived:
        stmt = stmt.where(Project.archived.is_(False))
    return list((await db.scalars(stmt)).all())


async def get_project(db: AsyncSession, ref: int | str) -> Project:
    """Resolve by numeric id or slug."""
    if isinstance(ref, str) and not ref.isdigit():
        condition = Project.slug == ref
    else:
        condition = Project.id == int(ref)
    project = await db.scalar(select(Project).where(condition))
    if project is None:
        raise NotFound(f"project {ref!r} not found")
    return project


async def create_project(
    db: AsyncSession, data: schemas.ProjectCreate, actor: str = "user"
) -> Project:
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
    events.record(db, "project", project.id, "created", actor)
    await db.commit()
    events.publish("project.created", {"id": project.id})
    return project


async def update_project(
    db: AsyncSession, project_id: int, data: schemas.ProjectUpdate, actor: str = "user"
) -> Project:
    project = await get_project(db, project_id)
    taken_by_other = (
        data.key
        and data.key != project.key
        and await db.scalar(select(Project.id).where(Project.key == data.key))
    )
    if taken_by_other:
        raise Invalid(f"the key {data.key} is already used by another project")
    apply_changes(project, data.model_dump(exclude_unset=True, mode="json"))
    events.record(db, "project", project.id, "updated", actor)
    await db.commit()
    events.publish("project.updated", {"id": project.id})
    return project


async def delete_project(db: AsyncSession, project_id: int, actor: str = "user") -> None:
    project = await get_project(db, project_id)
    await db.delete(project)
    events.record(db, "project", project_id, "deleted", actor)
    await db.commit()
    events.publish("project.deleted", {"id": project_id})
