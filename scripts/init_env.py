#!/usr/bin/env python3
"""Create .env from .env.example when it is missing, with fresh secrets filled in.

Generates TRACKER_SECRET_KEY and the first admin's password and prints the password once
(not with --quiet, which CI uses).
Ports (WEB_PORT, API_PORT, DB_PORT, WEB_PROD_PORT) and COMPOSE_PROJECT_NAME set in the environment
are written into the new .env, and CORS_ORIGINS and TRACKER_PUBLIC_URL follow WEB_PORT (TT-034), so
a worktree's stack keeps its own ports in later commands.
Leaves an existing .env untouched.
"""

import base64
import os
import re
import secrets
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORTS = ("WEB_PORT", "API_PORT", "DB_PORT", "WEB_PROD_PORT")


def _set(text, key, value):
    return re.sub(rf"^{key}=.*$", lambda _: f"{key}={value}", text, flags=re.M)


def fill(example, environ=None):
    """The new .env text and the generated admin password."""
    environ = {} if environ is None else environ
    password = secrets.token_urlsafe(18)
    key = base64.b64encode(secrets.token_bytes(32)).decode()
    text = _set(example, "TRACKER_SECRET_KEY", key)
    text = _set(text, "TRACKER_ADMIN_PASSWORD", password)
    for name in PORTS:
        value = environ.get(name)
        if value is None:
            continue
        if not value.isdigit():
            raise SystemExit(f"{name} must be a port number, not {value!r}")
        text = _set(text, name, value)
    if environ.get("WEB_PORT"):
        web = f"http://localhost:{environ['WEB_PORT']}"
        text = _set(text, "CORS_ORIGINS", f'["{web}"]')
        text = _set(text, "TRACKER_PUBLIC_URL", web)
    if environ.get("COMPOSE_PROJECT_NAME"):
        text = text.rstrip("\n") + f"\n\nCOMPOSE_PROJECT_NAME={environ['COMPOSE_PROJECT_NAME']}\n"
    return text, password


def main(root=ROOT, quiet=False, environ=None):
    target = root / ".env"
    if target.exists():
        return 0
    text, password = fill((root / ".env.example").read_text(), os.environ if environ is None else environ)
    target.write_text(text)
    if quiet:  # CI: the values stay in .env and never reach the log
        return 0
    user = re.search(r"^TRACKER_ADMIN_USERNAME=(.*)$", text, flags=re.M)
    print(f"Created .env. First sign-in: user {user.group(1) if user else 'admin'}, password {password}")
    print("(it is also in .env; the authenticator QR code appears on first sign-in)")
    return 0


if __name__ == "__main__":
    sys.exit(main(quiet="--quiet" in sys.argv))
