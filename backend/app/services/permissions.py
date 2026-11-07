"""The only place that decides who may do what.

Roles, from least to most: auditor (read), reviewer (read and comment), editor (change content),
admin (administer the project and its members). A person has a role per project from a membership;
a board membership replaces it on that board only. An application auditor is an auditor of every
project without any stored row. Nobody else sees a project they are not a member of, not even an
application admin: for them it does not exist.

A personal project (TT-041, ADR-0012) belongs to one person: its owner is its project admin and
nobody else has any role there, whatever memberships exist, application admins and auditors included.
"""

from sqlalchemy import ColumnElement, and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    AppRole,
    BoardMembership,
    MemberRole,
    Project,
    ProjectMembership,
    User,
)
from app.services.errors import Forbidden, NotFound
from app.services.principal import Principal

RANK = {
    MemberRole.auditor.value: 1,
    MemberRole.reviewer.value: 2,
    MemberRole.editor.value: 3,
    MemberRole.admin.value: 4,
}
# The lowest role that may do each kind of thing.
NEEDS = {"read": 1, "comment": 2, "write": 3, "administer": 4}


def require_app_admin(principal: Principal) -> None:
    if principal.app_role != AppRole.admin.value:
        raise Forbidden("only application admins can do this")


def require_not_auditor(principal: Principal) -> None:
    """For things that belong to no project (Claude session logs): auditors only read."""
    if principal.app_role == AppRole.auditor.value:
        raise Forbidden("auditors can only read")


def _others_personal(principal: Principal):
    """The ids of other people's personal projects: never visible (ADR-0012)."""
    return select(Project.id).where(
        Project.personal_owner_id.is_not(None), Project.personal_owner_id != principal.user_id
    )


def visible_clause(principal: Principal, column) -> ColumnElement[bool]:
    """`column IN visible projects`, for filtering rows that carry a project id."""
    if principal.app_role == AppRole.auditor.value:
        # Every project but other people's personal ones (rows without a project stay visible).
        return or_(column.is_(None), column.not_in(_others_personal(principal)))
    member_of = select(ProjectMembership.project_id).where(
        ProjectMembership.user_id == principal.user_id
    )
    own = select(Project.id).where(Project.personal_owner_id == principal.user_id)
    return or_(
        and_(column.in_(member_of), column.not_in(_others_personal(principal))),
        column.in_(own),
    )


async def project_role(db: AsyncSession, principal: Principal, project_id: int) -> str | None:
    """The person's role in a project: the owner's admin role on a personal project (nobody
    else's), else their membership, else auditor for application auditors."""
    found = (
        await db.execute(
            select(Project.personal_owner_id, ProjectMembership.role)
            .outerjoin(
                ProjectMembership,
                and_(
                    ProjectMembership.project_id == Project.id,
                    ProjectMembership.user_id == principal.user_id,
                ),
            )
            .where(Project.id == project_id)
        )
    ).first()
    if found is None:
        return None
    owner, role = found
    if owner is not None:
        return MemberRole.admin.value if owner == principal.user_id else None
    if role is None and principal.app_role == AppRole.auditor.value:
        return MemberRole.auditor.value
    return role


async def role_for(
    db: AsyncSession, principal: Principal, project_id: int, board_id: int | None = None
) -> str | None:
    """The role on a board: the board override if there is one, else the project role.
    (A personal project has no board roles: the members service refuses them.)"""
    role = await project_role(db, principal, project_id)
    if role is None or board_id is None:
        return role
    override = await db.scalar(
        select(BoardMembership.role).where(
            BoardMembership.board_id == board_id, BoardMembership.user_id == principal.user_id
        )
    )
    return override or role


async def authorize(
    db: AsyncSession,
    principal: Principal,
    project_id: int,
    action: str,
    *,
    missing: str,
    board_id: int | None = None,
) -> str:
    """Return the role if it allows `action`. `missing` is the not-found message the caller
    would give for a thing that does not exist: a project the person cannot see gets the same."""
    role = await role_for(db, principal, project_id, board_id)
    if role is None:
        raise NotFound(missing)
    if RANK[role] < NEEDS[action]:
        raise Forbidden(f"your role here is {role}, which does not allow this")
    return role


async def can_see(db: AsyncSession, principal: Principal, project_id: int) -> bool:
    """Whether the person may see the project right now."""
    return project_id in await visible_projects(db, principal, {project_id})


async def visible_projects(
    db: AsyncSession, principal: Principal, project_ids: set[int]
) -> set[int]:
    """Of these projects, those the person can see right now, in a fixed number of queries
    (a live stream checks each batch of events with it, TT-045)."""
    pairs = {(p, principal.user_id) for p in project_ids}
    return {p for p, _ in await who_can_see(db, pairs)}


async def writers(db: AsyncSession, project_id: int, board_id: int) -> set[int]:
    """The people who may write on a board (TT-041: who can be assigned there). On a personal
    project only its owner; elsewhere the project role, replaced by a board override."""
    owner = await db.scalar(select(Project.personal_owner_id).where(Project.id == project_id))
    if owner is not None:
        return {owner}
    rows = await db.execute(
        select(ProjectMembership.user_id, ProjectMembership.role, BoardMembership.role)
        .outerjoin(
            BoardMembership,
            and_(
                BoardMembership.user_id == ProjectMembership.user_id,
                BoardMembership.board_id == board_id,
            ),
        )
        .where(ProjectMembership.project_id == project_id)
    )
    return {uid for uid, role, override in rows if RANK[override or role] >= NEEDS["write"]}


async def readers(db: AsyncSession, project_id: int) -> set[int]:
    """The members of a project, any role (TT-047: who can be an idea's inventor). On a personal
    project only its owner. Application auditors without a membership are not included."""
    owner = await db.scalar(select(Project.personal_owner_id).where(Project.id == project_id))
    if owner is not None:
        return {owner}
    rows = await db.scalars(
        select(ProjectMembership.user_id).where(ProjectMembership.project_id == project_id)
    )
    return set(rows)


async def who_can_see(db: AsyncSession, pairs: set[tuple[int, int]]) -> set[tuple[int, int]]:
    """Of (project id, user id) pairs, those whose person can see the project right now: an
    enabled account and a role there (`project_role`'s rule, for many pairs in three queries)."""
    if not pairs:
        return set()
    project_ids = {p for p, _ in pairs}
    user_ids = {u for _, u in pairs}
    fresh = select(User).where(User.id.in_(user_ids)).execution_options(populate_existing=True)
    people = {u.id: u for u in await db.scalars(fresh)}  # "right now": not a cached copy
    owners = dict(
        (
            await db.execute(
                select(Project.id, Project.personal_owner_id).where(Project.id.in_(project_ids))
            )
        ).all()
    )
    members = set(
        (
            await db.execute(
                select(ProjectMembership.project_id, ProjectMembership.user_id).where(
                    ProjectMembership.project_id.in_(project_ids),
                    ProjectMembership.user_id.in_(user_ids),
                )
            )
        ).all()
    )
    seen = set()
    for project_id, user_id in pairs:
        user = people.get(user_id)
        if user is None or user.disabled_at is not None:
            continue
        owner = owners.get(project_id)
        if owner is not None:
            ok = owner == user_id
        else:
            ok = (project_id, user_id) in members or user.app_role == AppRole.auditor.value
        if ok:
            seen.add((project_id, user_id))
    return seen
