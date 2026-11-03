"""Who belongs to a project (admin, editor, reviewer, auditor) and the per-board overrides."""

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, BoardMembership, MemberRole, ProjectMembership, User
from app.services import audit, events, projects
from app.services.boards import get_board
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal

BOARD_ROLES = (MemberRole.editor.value, MemberRole.reviewer.value, MemberRole.auditor.value)


async def list_members(
    db: AsyncSession, principal: Principal, project_id: int
) -> list[schemas.MemberOut]:
    """Anyone who can see the project can see who is in it."""
    await projects.get_project(db, principal, project_id)
    rows = (
        await db.execute(
            select(ProjectMembership, User.username)
            .join(User, User.id == ProjectMembership.user_id)
            .where(ProjectMembership.project_id == project_id)
            .order_by(User.username)
        )
    ).all()
    overrides = (
        await db.execute(
            select(BoardMembership)
            .join(Board, Board.id == BoardMembership.board_id)
            .where(Board.project_id == project_id)
        )
    ).scalars()
    by_user: dict[int, list[schemas.BoardRole]] = {}
    for o in overrides:
        by_user.setdefault(o.user_id, []).append(
            schemas.BoardRole(board_id=o.board_id, role=o.role)
        )
    return [
        schemas.MemberOut(
            user_id=m.user_id, username=name, role=m.role, boards=by_user.get(m.user_id, [])
        )
        for m, name in rows
    ]


async def member_candidates(
    db: AsyncSession, principal: Principal, project_id: int
) -> list[schemas.CandidateOut]:
    """Active people who are not in the project yet: what a project admin may pick from."""
    project = await projects.get_project(db, principal, project_id, "administer")
    members = select(ProjectMembership.user_id).where(ProjectMembership.project_id == project.id)
    rows = await db.scalars(
        select(User)
        .where(User.disabled_at.is_(None), User.id.not_in(members))
        .order_by(User.username)
    )
    return [
        schemas.CandidateOut(id=u.id, username=u.username, display_name=u.display_name)
        for u in rows
    ]


async def _member(db: AsyncSession, project_id: int, user_id: int) -> ProjectMembership:
    row = await db.scalar(
        select(ProjectMembership)
        .where(ProjectMembership.project_id == project_id, ProjectMembership.user_id == user_id)
        .with_for_update()
    )
    if row is None:
        raise NotFound(f"user {user_id} is not a member of this project")
    return row


async def _admins(db: AsyncSession, project_id: int) -> int:
    return (
        await db.scalar(
            select(func.count()).where(
                ProjectMembership.project_id == project_id,
                ProjectMembership.role == MemberRole.admin.value,
            )
        )
        or 0
    )


def _announce(project_id: int) -> None:
    events.publish("member.updated", {"project_id": project_id}, project_id)


async def add_member(
    db: AsyncSession, principal: Principal, project_id: int, data: schemas.MemberAdd
) -> schemas.MemberOut:
    project = await projects.get_project(db, principal, project_id, "administer")
    user = await db.scalar(
        select(User).where(
            User.username == data.username.strip().lower(), User.disabled_at.is_(None)
        )
    )
    if user is None:
        raise Invalid(f"no active user {data.username!r}")
    if await db.scalar(
        select(ProjectMembership.id).where(
            ProjectMembership.project_id == project.id, ProjectMembership.user_id == user.id
        )
    ):
        raise Invalid(f"{user.username} is already a member of this project")
    db.add(ProjectMembership(project_id=project.id, user_id=user.id, role=data.role.value))
    audit.security_event(
        db,
        "membership",
        "membership.changed",
        project.id,
        actor=principal,
        payload={"user_id": user.id, "role": data.role.value},
    )
    await db.commit()
    _announce(project.id)
    return schemas.MemberOut(
        user_id=user.id, username=user.username, role=data.role.value, boards=[]
    )


async def set_member_role(
    db: AsyncSession, principal: Principal, project_id: int, user_id: int, role: MemberRole
) -> None:
    await projects.get_project(db, principal, project_id, "administer")
    row = await _member(db, project_id, user_id)
    demoting = row.role == MemberRole.admin.value and role != MemberRole.admin
    if demoting and await _admins(db, project_id) <= 1:
        raise Invalid("a project must keep at least one project admin")
    audit.security_event(
        db,
        "membership",
        "membership.changed",
        project_id,
        actor=principal,
        payload={"user_id": user_id, "from": row.role, "role": role.value},
    )
    row.role = role.value
    await db.commit()
    _announce(project_id)


async def remove_member(
    db: AsyncSession, principal: Principal, project_id: int, user_id: int
) -> None:
    await projects.get_project(db, principal, project_id, "administer")
    row = await _member(db, project_id, user_id)
    if row.role == MemberRole.admin.value and await _admins(db, project_id) <= 1:
        raise Invalid("a project must keep at least one project admin")
    await db.execute(
        delete(BoardMembership).where(
            BoardMembership.user_id == user_id,
            BoardMembership.board_id.in_(select(Board.id).where(Board.project_id == project_id)),
        )
    )
    await db.delete(row)
    audit.security_event(
        db,
        "membership",
        "membership.removed",
        project_id,
        actor=principal,
        payload={"user_id": user_id},
    )
    await db.commit()
    _announce(project_id)


async def set_board_member(
    db: AsyncSession, principal: Principal, board_id: int, user_id: int, role: str
) -> None:
    """Give a project member a different role on one board (never admin)."""
    board = await get_board(db, principal, board_id, "administer")
    if role not in BOARD_ROLES:
        raise Invalid(f"a board role is one of {list(BOARD_ROLES)}; admins are project-wide")
    await _member(db, board.project_id, user_id)
    row = await db.scalar(
        select(BoardMembership).where(
            BoardMembership.board_id == board.id, BoardMembership.user_id == user_id
        )
    )
    if row is None:
        db.add(BoardMembership(board_id=board.id, user_id=user_id, role=role))
    else:
        row.role = role
    audit.security_event(
        db,
        "board_membership",
        "membership.changed",
        board.id,
        actor=principal,
        payload={"user_id": user_id, "role": role},
    )
    await db.commit()
    _announce(board.project_id)


async def remove_board_member(
    db: AsyncSession, principal: Principal, board_id: int, user_id: int
) -> None:
    board = await get_board(db, principal, board_id, "administer")
    result = await db.execute(
        delete(BoardMembership).where(
            BoardMembership.board_id == board.id, BoardMembership.user_id == user_id
        )
    )
    if not result.rowcount:
        raise NotFound("that person has no role of their own on this board")
    audit.security_event(
        db,
        "board_membership",
        "membership.removed",
        board.id,
        actor=principal,
        payload={"user_id": user_id},
    )
    await db.commit()
    _announce(board.project_id)
