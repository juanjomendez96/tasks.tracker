"""Authenticated encryption (AES-GCM) for secrets kept in the database, and token hashing."""

import base64
import binascii
import hashlib
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import settings

_AAD = b"tasks-tracker-totp"


class SecretKeyError(RuntimeError):
    """TRACKER_SECRET_KEY is missing or unusable. The message never contains the key."""


def _key(value: str) -> bytes:
    if not value or value == "change-me":
        raise SecretKeyError(
            "TRACKER_SECRET_KEY is not set (or still the example value). "
            "Generate one with: openssl rand -base64 32"
        )
    try:
        key = base64.b64decode(value, validate=True)
    except binascii.Error:
        key = b""
    if len(key) != 32:
        raise SecretKeyError(
            "TRACKER_SECRET_KEY must be 32 random bytes in base64. "
            "Generate one with: openssl rand -base64 32"
        )
    return key


def check_secret_key(value: str | None = None) -> None:
    """Raise SecretKeyError unless the key is usable; called at start-up."""
    _key(settings.tracker_secret_key if value is None else value)


def encrypt(plain: str) -> bytes:
    nonce = os.urandom(12)
    return nonce + AESGCM(_key(settings.tracker_secret_key)).encrypt(nonce, plain.encode(), _AAD)


def decrypt(blob: bytes) -> str:
    try:
        plain = AESGCM(_key(settings.tracker_secret_key)).decrypt(blob[:12], blob[12:], _AAD)
    except InvalidTag as exc:
        raise SecretKeyError("a stored secret cannot be decrypted with TRACKER_SECRET_KEY") from exc
    return plain.decode()


def sha256(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()
