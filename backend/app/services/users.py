"""Accounts: the first admin from the environment, and (later) user administration."""

import binascii
import logging
import re

import pyotp
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.config import settings
from app.models import (
    ApiToken,
    AppRole,
    BoardMembership,
    MemberRole,
    PendingLogin,
    Project,
    ProjectMembership,
    RecoveryCode,
    TotpCredential,
    User,
    UserSession,
)
from app.services import audit, auth, clock, crypto, passwords, permissions
from app.services.errors import Invalid, NotFound, Unauthenticated
from app.services.principal import Principal

log = logging.getLogger("app.users")

USERNAME_RE = re.compile(r"^[a-z0-9._-]{3,40}$")


def normalize_username(value: str) -> str:
    return value.strip().lower()


def validate_username(username: str) -> str:
    username = normalize_username(username)
    if not USERNAME_RE.match(username):
        raise Invalid(
            "a username has 3 to 40 characters: lower-case letters, digits, '.', '_' or '-'"
        )
    return username


async def add_user(
    db: AsyncSession,
    username: str,
    password: str,
    role: str = AppRole.user.value,
    *,
    must_change_password: bool = False,
    display_name: str = "",
) -> User:
    """Create an account (no permission check: callers decide who may). Does not commit."""
    username = validate_username(username)
    passwords.validate(password)
    if role not in {r.value for r in AppRole}:
        raise Invalid(f"role must be one of {[r.value for r in AppRole]}")
    if await db.scalar(select(User.id).where(User.username == username)):
        raise Invalid(f"the username {username!r} is already taken")
    user = User(
        username=username,
        display_name=display_name,
        password_hash=await passwords.hash_password(password),
        app_role=role,
        must_change_password=must_change_password,
    )
    db.add(user)
    await db.flush()
    return user


async def bootstrap_admin(db: AsyncSession) -> User | None:
    """Create the first application admin from TRACKER_ADMIN_* when no admin exists yet.

    Once an admin exists the variables change nothing. The new admin becomes project admin of
    every project that already exists, so nothing is left unreachable.
    """
    if await db.scalar(select(User.id).where(User.app_role == AppRole.admin.value).limit(1)):
        return None
    username = normalize_username(settings.tracker_admin_username)
    password = settings.tracker_admin_password
    if not username:
        log.warning("No application admin exists and TRACKER_ADMIN_USERNAME is not set.")
        return None
    if len(password) < passwords.MIN_LENGTH or not USERNAME_RE.match(username):
        log.warning(
            "No application admin was created: TRACKER_ADMIN_PASSWORD must have at least %d "
            "characters and TRACKER_ADMIN_USERNAME 3 to 40 of a-z, 0-9, '.', '_', '-'.",
            passwords.MIN_LENGTH,
        )
        return None
    user = await add_user(db, username, password, AppRole.admin.value)
    secret = settings.tracker_admin_totp_secret.strip().replace(" ", "")
    if secret:
        try:
            pyotp.TOTP(secret).now()  # refuses anything that is not base32
        except (binascii.Error, ValueError):
            log.warning("TRACKER_ADMIN_TOTP_SECRET is not valid base32; it was ignored.")
        else:
            db.add(
                TotpCredential(
                    user_id=user.id,
                    secret_encrypted=crypto.encrypt(secret),
                    confirmed_at=clock.now(),
                )
            )
    await grant_admin_everywhere(db, user)
    await db.commit()
    log.info("Created the first application admin %r.", user.username)
    return user


async def grant_admin_everywhere(db: AsyncSession, user: User) -> None:
    member_of = set(
        (
            await db.scalars(
                select(ProjectMembership.project_id).where(ProjectMembership.user_id == user.id)
            )
        ).all()
    )
    for project_id in (await db.scalars(select(Project.id))).all():
        if project_id not in member_of:
            db.add(ProjectMembership(project_id=project_id, user_id=user.id, role="admin"))


# --- User administration (application admins only) ---------------------------------------
async def _get(db: AsyncSession, user_id: int) -> User:
    user = await db.scalar(select(User).where(User.id == user_id).with_for_update())
    if user is None:
        raise NotFound(f"user {user_id} not found")
    return user


async def _out(db: AsyncSession, principal: Principal, users: list[User]) -> list[schemas.UserOut]:
    ids = [u.id for u in users]
    enrolled = set(
        (
            await db.scalars(
                select(TotpCredential.user_id).where(TotpCredential.confirmed_at.is_not(None))
            )
        ).all()
    )
    in_any = set(
        (
            await db.scalars(
                select(ProjectMembership.user_id).where(ProjectMembership.user_id.in_(ids))
            )
        ).all()
    )
    visible: dict[int, list[schemas.UserProject]] = {}
    rows = await db.execute(
        select(ProjectMembership.user_id, Project.id, Project.name, ProjectMembership.role)
        .join(Project, Project.id == ProjectMembership.project_id)
        .where(
            ProjectMembership.user_id.in_(ids),
            permissions.visible_clause(principal, Project.id),
        )
        .order_by(Project.name)
    )
    for user_id, project_id, name, role in rows:
        visible.setdefault(user_id, []).append(
            schemas.UserProject(project_id=project_id, name=name, role=role)
        )
    now = clock.now()
    return [
        schemas.UserOut(
            id=u.id,
            username=u.username,
            display_name=u.display_name,
            app_role=u.app_role,
            must_change_password=u.must_change_password,
            disabled=u.disabled_at is not None,
            locked=u.locked_until is not None and u.locked_until > now,
            mfa_enrolled=u.id in enrolled,
            created_at=u.created_at,
            removed=u.disabled_at is not None and u.id not in in_any,
            projects=visible.get(u.id, []),
        )
        for u in users
    ]


async def list_users(db: AsyncSession, principal: Principal) -> list[schemas.UserOut]:
    permissions.require_app_admin(principal)
    rows = (await db.scalars(select(User).order_by(User.username))).all()
    return await _out(db, principal, list(rows))


async def create_user(
    db: AsyncSession, principal: Principal, data: schemas.UserCreate
) -> schemas.UserOut:
    """The password is temporary: the person must change it at their first sign-in."""
    permissions.require_app_admin(principal)
    user = await add_user(
        db,
        data.username,
        data.password,
        data.app_role.value,
        must_change_password=True,
        display_name=data.display_name,
    )
    audit.security_event(
        db, "user", "user.created", user.id, actor=principal, payload={"role": user.app_role}
    )
    await db.commit()
    return (await _out(db, principal, [user]))[0]


async def _other_enabled_admins(db: AsyncSession, user_id: int) -> int:
    return (
        await db.scalar(
            select(func.count()).where(
                User.app_role == AppRole.admin.value,
                User.disabled_at.is_(None),
                User.id != user_id,
            )
        )
        or 0
    )


async def _end_credentials(db: AsyncSession, user_id: int, *, tokens: bool) -> None:
    await db.execute(delete(UserSession).where(UserSession.user_id == user_id))
    await db.execute(delete(PendingLogin).where(PendingLogin.user_id == user_id))
    if tokens:
        await db.execute(
            update(ApiToken)
            .where(ApiToken.user_id == user_id, ApiToken.revoked_at.is_(None))
            .values(revoked_at=clock.now())
        )


async def update_user(
    db: AsyncSession, principal: Principal, user_id: int, data: schemas.UserUpdate
) -> schemas.UserOut:
    permissions.require_app_admin(principal)
    user = await _get(db, user_id)
    new_role = data.app_role.value if data.app_role else user.app_role
    disabling = data.disabled is True and user.disabled_at is None
    if disabling and user.id == principal.user_id:
        raise Invalid("you cannot disable your own account")
    loses_admin = (
        user.disabled_at is None
        and user.app_role == AppRole.admin.value
        and (new_role != AppRole.admin.value or disabling)
    )
    if loses_admin and not await _other_enabled_admins(db, user.id):
        raise Invalid("there must always be one enabled application admin")
    if new_role != user.app_role:
        audit.security_event(
            db,
            "user",
            "user.role_changed",
            user.id,
            actor=principal,
            payload={"from": user.app_role, "to": new_role},
        )
        user.app_role = new_role
    if disabling:
        user.disabled_at = clock.now()
        await _end_credentials(db, user.id, tokens=True)
        audit.security_event(db, "user", "user.disabled", user.id, actor=principal)
    elif data.disabled is False and user.disabled_at is not None:
        user.disabled_at = None
        audit.security_event(db, "user", "user.enabled", user.id, actor=principal)
    await db.commit()
    return (await _out(db, principal, [user]))[0]


async def remove_user(db: AsyncSession, principal: Principal, user_id: int) -> schemas.UserOut:
    """Take a disabled user out of every project and board (TT-012, option a).

    The account row stays, so the history keeps the name. Refused as a whole, changing nothing,
    for an enabled account, for yourself, and while the user is the only admin of a project.
    """
    permissions.require_app_admin(principal)
    user = await _get(db, user_id)
    if user.id == principal.user_id:
        raise Invalid("you cannot remove your own account")
    if user.disabled_at is None:
        raise Invalid("disable the account first, then remove it")
    memberships = (
        await db.scalars(select(ProjectMembership).where(ProjectMembership.user_id == user.id))
    ).all()
    project_ids = sorted(m.project_id for m in memberships)
    sole = []
    for m in memberships:
        if m.role != MemberRole.admin.value:
            continue
        others = await db.scalar(
            select(func.count()).where(
                ProjectMembership.project_id == m.project_id,
                ProjectMembership.role == MemberRole.admin.value,
                ProjectMembership.user_id != user.id,
            )
        )
        if not others:
            sole.append(m.project_id)
    if sole:
        names = (
            await db.scalars(
                select(Project.name).where(Project.id.in_(sole)).order_by(Project.name)
            )
        ).all()
        raise Invalid(
            f"{user.username} is the only admin of {', '.join(names)}: "
            "make someone else an admin there first"
        )
    await db.execute(delete(BoardMembership).where(BoardMembership.user_id == user.id))
    await db.execute(delete(ProjectMembership).where(ProjectMembership.user_id == user.id))
    await _end_credentials(db, user.id, tokens=True)
    audit.security_event(
        db, "user", "user.removed", user.id, actor=principal, payload={"project_ids": project_ids}
    )
    await db.commit()
    return (await _out(db, principal, [user]))[0]


async def reset_password(
    db: AsyncSession, principal: Principal, user_id: int, password: str
) -> schemas.UserOut:
    """Set a temporary password; the person must change it at their next sign-in."""
    permissions.require_app_admin(principal)
    passwords.validate(password)
    user = await _get(db, user_id)
    user.password_hash = await passwords.hash_password(password)
    user.must_change_password = True
    user.failed_sign_ins, user.locked_until = 0, None
    await _end_credentials(db, user.id, tokens=False)
    audit.security_event(db, "user", "user.password_reset", user.id, actor=principal)
    await db.commit()
    return (await _out(db, principal, [user]))[0]


async def reset_mfa(db: AsyncSession, principal: Principal, user_id: int) -> schemas.UserOut:
    """Forget the authenticator and recovery codes; the next sign-in starts enrolment again."""
    permissions.require_app_admin(principal)
    user = await _get(db, user_id)
    await db.execute(delete(RecoveryCode).where(RecoveryCode.user_id == user.id))
    await db.execute(delete(TotpCredential).where(TotpCredential.user_id == user.id))
    await _end_credentials(db, user.id, tokens=False)
    audit.security_event(db, "auth", "auth.mfa_reset", user.id, actor=principal)
    await db.commit()
    return (await _out(db, principal, [user]))[0]


async def change_own_password(
    db: AsyncSession, principal: Principal, current: str, new: str
) -> None:
    """Needs the current password (a wrong one counts toward the lockout); ends other sessions."""
    passwords.validate(new)
    user = await auth.lock_user(db, principal.user_id)
    if not await passwords.verify(user.password_hash, current):
        await auth.register_failure(db, user, "password_change")
        raise Unauthenticated("The current password is not right.")
    user.password_hash = await passwords.hash_password(new)
    user.must_change_password = False
    await db.execute(
        delete(UserSession).where(
            UserSession.user_id == user.id, UserSession.id != principal.session_id
        )
    )
    audit.security_event(db, "auth", "auth.password_changed", user.id, actor=principal)
    await db.commit()
