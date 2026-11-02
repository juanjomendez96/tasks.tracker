"""Accounts: the first admin from the environment, and (later) user administration."""

import binascii
import logging
import re

import pyotp
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import AppRole, Project, ProjectMembership, TotpCredential, User
from app.services import clock, crypto, passwords
from app.services.errors import Invalid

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
