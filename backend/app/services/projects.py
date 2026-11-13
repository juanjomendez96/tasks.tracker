import re

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import AppRole, Board, Column, MemberRole, Project, ProjectMembership, User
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
# `personal` as a project reference is always the caller's own personal project (TT-041, D9).
PERSONAL = "personal"
# Held until commit while a project is created, so two creations at once never derive the same key
# (TT-039). Any constant works; this one spells "proj".
CREATE_LOCK = 0x70726F6A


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


def personal_key(username: str, taken: set[str]) -> str:
    """ "ana.garcia" -> ANAGARCI; a number is added when the key is taken (TT-041, D3)."""
    base = re.sub(r"^[0-9]+", "", re.sub(r"[^A-Za-z0-9]", "", username).upper())[:8] or "ME"
    key, n = base.ljust(2, "X"), 1
    while key in taken:
        n += 1
        key = f"{base}{n}"
    return key


def refuse_personal(project: Project) -> None:
    """For what a personal project cannot do: share it, delete it (TT-041, ADR-0012)."""
    if project.personal:
        raise Invalid("a personal project is yours alone: it has no members and cannot be deleted")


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
        if project.personal:  # its owner is its admin, and nobody else is anything (ADR-0012)
            mine = project.personal_owner_id == principal.user_id
            project.my_role = MemberRole.admin.value if mine else None
        else:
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
    """Resolve by numeric id or slug. A project the person cannot see does not exist for them.
    `personal` is the caller's own personal project, made on first use (TT-041)."""
    if ref == PERSONAL:
        project = await ensure_personal(db, principal)
        await annotate_roles(db, principal, [project])  # its owner is its admin: any action
        return project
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


async def get_project_for_access(db: AsyncSession, principal: Principal, ref: int | str) -> Project:
    """For managing who is in a project (TT-026, D1): application admins reach every project,
    member or not; anyone else needs to be its project admin. Only the members service uses this:
    it opens the project's access, never its content. A personal project has no access to manage:
    its owner is told so, everyone else gets the outsider's 404 (TT-041, ADR-0012)."""
    if principal.app_role != AppRole.admin.value or ref == PERSONAL:
        project = await get_project(db, principal, ref, "administer")
    else:
        if isinstance(ref, str) and not ref.isdigit():
            project = await db.scalar(select(Project).where(Project.slug == ref))
        else:
            project = await db.get(Project, int(ref))
        if project is None or (project.personal and project.personal_owner_id != principal.user_id):
            raise NotFound(f"project {ref!r} not found")
    refuse_personal(project)
    return project


async def ensure_personal(db: AsyncSession, principal: Principal) -> Project:
    """The person's personal project, made the first time it is asked for (TT-041): "Personal",
    slug personal-<username>, a key from the username, one board with the default columns."""
    mine = select(Project).where(Project.personal_owner_id == principal.user_id)
    project = await db.scalar(mine)
    if project is not None:
        return project
    # Like _build: no other project is made until this one commits, so keys never clash (TT-039).
    await db.execute(select(func.pg_advisory_xact_lock(CREATE_LOCK)))
    project = await db.scalar(mine)
    if project is not None:  # made meanwhile by another request of the same person
        return project
    base = f"{PERSONAL}-{slugify(principal.username)}"
    slugs = set((await db.scalars(select(Project.slug).where(Project.slug.like(f"{base}%")))).all())
    slug, n = base, 2
    while slug in slugs:
        slug, n = f"{base}-{n}", n + 1
    taken = set((await db.scalars(select(Project.key))).all())
    project = Project(
        slug=slug,
        key=personal_key(principal.username, taken),
        name="Personal",
        description="",
        personal_owner_id=principal.user_id,
        boards=[Board(name="Board", slug="board", position=STEP, columns=default_columns())],
    )
    db.add(project)
    try:
        await db.flush()
    except IntegrityError:  # made at the same moment by another request of the same person
        await db.rollback()
        return (await db.scalars(mine)).one()
    events.record(db, "project", project.id, "created", principal, {"personal": True})
    await db.commit()
    events.publish("project.created", {"id": project.id}, project.id)
    return project


async def access_list(db: AsyncSession, principal: Principal) -> list[schemas.ProjectAccessOut]:
    """Every project and how many project admins it has: the Users page's projects (TT-026)."""
    permissions.require_app_admin(principal)
    admins = (
        select(func.count())
        .where(
            ProjectMembership.project_id == Project.id,
            ProjectMembership.role == MemberRole.admin.value,
        )
        .scalar_subquery()
    )
    rows = await db.execute(
        select(Project.id, Project.name, Project.slug, admins)
        .where(Project.personal_owner_id.is_(None))  # nobody manages a personal project (TT-041)
        .order_by(Project.name, Project.id)
    )
    return [
        schemas.ProjectAccessOut(id=i, name=name, slug=slug, admins=n) for i, name, slug, n in rows
    ]


async def _build(db: AsyncSession, data: schemas.ProjectCreate) -> Project:
    await db.execute(select(func.pg_advisory_xact_lock(CREATE_LOCK)))
    slug = data.slug or slugify(data.name)
    if slug == PERSONAL:
        raise Invalid("the address 'personal' is reserved for each person's own personal project")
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
    """Only application admins create projects. A named first project admin must be an active
    user; without one the project starts with no members (TT-026, D4)."""
    permissions.require_app_admin(principal)
    first = None
    if data.first_admin_username:
        first = await db.scalar(
            select(User).where(
                User.username == data.first_admin_username.strip().lower(),
                User.disabled_at.is_(None),
            )
        )
        if first is None:
            raise Invalid(f"no active user {data.first_admin_username!r}")
    project = await _build(db, data)
    if first is not None:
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
    if project.personal and data.archived:
        raise Invalid("a personal project cannot be archived")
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
    refuse_personal(project)
    await db.delete(project)
    events.record(db, "project", project_id, "deleted", principal)
    await db.commit()
    # Nobody can see a deleted project, so everyone hears that it went (its id only).
    events.publish("project.deleted", {"id": project_id})
    from app.services import images  # images needs this module first (import cycle)

    await images.purge(db)  # images of its tasks and ideas (TT-071); never raises
