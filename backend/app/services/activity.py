"""Reading the audit trail: a project's activity, and the security events."""

from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import ActivityLog, ApiToken, Board, Idea, Project, Task
from app.services import audit, column_rules, permissions, projects
from app.services.errors import Forbidden, NotFound
from app.services.principal import Principal
from app.services.tasks import user_names

PROJECT_ENTITIES = (
    "project", "board", "column", "task", "idea", "field", "tag", "view", "milestone", "note",
    "note_group",
)  # fmt: skip


def _sentence(row: ActivityLog) -> str:
    if row.action == "rules_changed":  # TT-056: which column rules were turned on or off
        return f"{column_rules.changed_sentence(row.payload)} ({row.entity_type})"
    return f"{row.action.replace('_', ' ').capitalize()} ({row.entity_type})"


async def list_project_activity(
    db: AsyncSession, principal: Principal, project_id: int, limit: int = 100
) -> list[schemas.ProjectActivityOut]:
    """What happened in a project, newest first. Anyone who can see the project may read it."""
    project = await projects.get_project(db, principal, project_id)
    boards = select(Board.id).where(Board.project_id == project.id)
    tasks = select(Task.id).where(Task.project_id == project.id)
    ideas = select(Idea.id).where(Idea.project_id == project.id)
    here = or_(
        and_(ActivityLog.entity_type == "project", ActivityLog.entity_id == project.id),
        and_(ActivityLog.entity_type == "board", ActivityLog.entity_id.in_(boards)),
        and_(ActivityLog.entity_type == "task", ActivityLog.entity_id.in_(tasks)),
        and_(ActivityLog.entity_type == "idea", ActivityLog.entity_id.in_(ideas)),
        # Things that were deleted no longer exist to look up: their row says where they were.
        ActivityLog.payload["project_id"].as_integer() == project.id,
    )
    found = (
        await db.scalars(
            select(ActivityLog)
            .where(ActivityLog.entity_type.in_(PROJECT_ENTITIES), here)
            .order_by(ActivityLog.id.desc())
            .limit(limit)
        )
    ).all()
    return await _rows(db, found)


async def _rows(db: AsyncSession, found) -> list[schemas.ProjectActivityOut]:
    names = await user_names(db, {r.actor_user_id for r in found if r.actor_user_id})
    return [
        schemas.ProjectActivityOut(
            id=r.id,
            entity_type=r.entity_type,
            entity_id=r.entity_id,
            action=r.action,
            actor=r.actor,
            actor_name=names.get(r.actor_user_id),
            summary=_sentence(r),
            created_at=r.created_at,
        )
        for r in found
    ]


async def list_rule_changes(
    db: AsyncSession, principal: Principal, board_id: int, limit: int = 5
) -> list[schemas.ProjectActivityOut]:
    """A board's latest column rule changes, newest first (TT-067): who, when and what."""
    missing = f"board {board_id} not found"
    board = await db.get(Board, board_id)
    if board is None:
        raise NotFound(missing)
    await permissions.authorize(
        db, principal, board.project_id, "read", missing=missing, board_id=board.id
    )
    found = (
        await db.scalars(
            select(ActivityLog)
            .where(
                ActivityLog.entity_type == "board",
                ActivityLog.entity_id == board.id,
                ActivityLog.action == "rules_changed",
            )
            .order_by(ActivityLog.id.desc())
            .limit(limit)
        )
    ).all()
    return await _rows(db, found)


def _require_security_reader(principal: Principal) -> None:
    if principal.app_role not in ("admin", "auditor"):
        raise Forbidden("only application admins and auditors can read the security events")


async def list_security_events(
    db: AsyncSession, principal: Principal, limit: int = 100, before_id: int | None = None
) -> list[schemas.SecurityEventOut]:
    """Sign-ins, lockouts, MFA, token, role and membership changes: newest first, in sentences."""
    _require_security_reader(principal)
    stmt = (
        select(ActivityLog)
        .where(ActivityLog.entity_type.in_(audit.SECURITY_ENTITIES))
        .order_by(ActivityLog.id.desc())
        .limit(min(limit, 500))
    )
    if before_id is not None:
        stmt = stmt.where(ActivityLog.id < before_id)
    found = list((await db.scalars(stmt)).all())

    user_ids = {r.actor_user_id for r in found if r.actor_user_id}
    user_ids |= {r.entity_id for r in found if r.entity_type in ("auth", "user")}
    user_ids |= {r.payload["user_id"] for r in found if isinstance(r.payload.get("user_id"), int)}
    names = await user_names(db, user_ids)
    token_names = dict(
        (
            await db.execute(
                select(ApiToken.id, ApiToken.name).where(
                    ApiToken.id.in_({r.entity_id for r in found if r.entity_type == "api_token"})
                )
            )
        ).all()
    )
    project_names = dict(
        (
            await db.execute(
                select(Project.id, Project.name).where(
                    Project.id.in_({r.entity_id for r in found if r.entity_type == "membership"})
                )
            )
        ).all()
    )
    board_names = dict(
        (
            await db.execute(
                select(Board.id, Board.name).where(
                    Board.id.in_(
                        {r.entity_id for r in found if r.entity_type == "board_membership"}
                    )
                )
            )
        ).all()
    )
    out = []
    for r in found:
        actor = names.get(r.actor_user_id) or "someone"
        target = names.get(r.entity_id) or "an unknown user"
        member = names.get(r.payload.get("user_id"), "someone")
        p = r.payload
        summary = {
            "auth.signed_in": f"{actor} signed in",
            "auth.signed_out": f"{actor} signed out",
            "auth.failed": f"Failed sign-in for {target} (step: {p.get('step', 'password')})",
            "auth.locked": f"{target} was locked out for 15 minutes",
            "auth.enrolled": f"{actor} set up an authenticator",
            "auth.recovery_used": f"{actor} signed in with a recovery code",
            "auth.mfa_reset": f"{actor} reset the authenticator of {target}",
            "auth.password_changed": f"{actor} changed their password",
            "user.created": f"{actor} created the account {target} (role {p.get('role')})",
            "user.role_changed": f"{actor} changed {target} from {p.get('from')} to {p.get('to')}",
            "user.disabled": f"{actor} disabled {target}",
            "user.enabled": f"{actor} enabled {target}",
            "user.password_reset": f"{actor} reset the password of {target}",
            "token.created": f"{actor} created the token “{token_names.get(r.entity_id, p.get('name'))}”",
            "token.revoked": f"{actor} revoked the token “{token_names.get(r.entity_id, '')}”",
            "membership.changed": (
                f"{actor} made {member} {p.get('role')} in "
                f"{project_names.get(r.entity_id) or board_names.get(r.entity_id) or 'a project'}"
            ),
            "membership.removed": (
                f"{actor} removed {member} from "
                f"{project_names.get(r.entity_id) or board_names.get(r.entity_id) or 'a project'}"
            ),
        }.get(r.action, r.action)
        out.append(
            schemas.SecurityEventOut(
                id=r.id,
                action=r.action,
                actor_name=names.get(r.actor_user_id),
                actor=r.actor,
                summary=summary,
                created_at=r.created_at,
            )
        )
    return out
