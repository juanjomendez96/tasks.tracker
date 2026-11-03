"""Security events (sign-ins, lockouts, role changes...) in the same append-only activity log.

Typed arguments only: callers pass ids, role names and reasons, never a secret value.
"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ActivityLog
from app.services.principal import Principal

# Entity types that make up the security trail (what GET /api/security-events returns).
SECURITY_ENTITIES = (
    "auth",
    "user",
    "api_token",
    "membership",
    "board_membership",
    "analytics",
    "report",
)


def security_event(
    db: AsyncSession,
    entity_type: str,
    action: str,
    target_id: int,
    *,
    actor: Principal | int | None = None,
    payload: dict | None = None,
) -> None:
    """Add a security row to the current transaction (caller commits).

    `actor` is who did it: a principal, a bare user id (someone signing themselves in), or None
    (an unknown person, e.g. a wrong username).
    """
    user_id = actor.user_id if isinstance(actor, Principal) else actor
    channel = actor.actor if isinstance(actor, Principal) else "user"
    db.add(
        ActivityLog(
            entity_type=entity_type,
            entity_id=target_id,
            action=action,
            actor=channel,
            actor_user_id=user_id,
            payload=payload or {},
        )
    )
