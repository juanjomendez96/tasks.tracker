"""Argon2id password hashing. Verification runs in a thread: it is deliberately slow."""

import asyncio

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.services.errors import Invalid

MIN_LENGTH = 12
MAX_LENGTH = 256

hasher = PasswordHasher()  # Argon2id with the library's current recommended parameters
_dummy: str | None = None


def validate(password: str) -> None:
    if len(password) < MIN_LENGTH:
        raise Invalid(f"the password must be at least {MIN_LENGTH} characters long")
    if len(password) > MAX_LENGTH:
        raise Invalid(f"the password must be at most {MAX_LENGTH} characters long")


async def hash_password(password: str) -> str:
    return await asyncio.to_thread(hasher.hash, password)


async def verify(stored: str, password: str) -> bool:
    try:
        return await asyncio.to_thread(hasher.verify, stored, password)
    except (VerificationError, InvalidHashError):
        return False


async def verify_dummy(password: str) -> None:
    """Spend the same time as a real check, so an unknown username is not faster to refuse."""
    global _dummy
    if _dummy is None:
        _dummy = await hash_password("not-a-real-account-password")
    await verify(_dummy, password)
