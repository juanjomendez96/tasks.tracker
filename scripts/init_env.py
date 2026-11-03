#!/usr/bin/env python3
"""Create .env from .env.example when it is missing, with fresh secrets filled in.

Generates TRACKER_SECRET_KEY and the first admin's password and prints the password once
(not with --quiet, which CI uses).
Leaves an existing .env untouched.
"""

import base64
import re
import secrets
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def fill(example: str) -> tuple[str, str]:
    """The new .env text and the generated admin password."""
    password = secrets.token_urlsafe(18)
    key = base64.b64encode(secrets.token_bytes(32)).decode()
    text = re.sub(r"^TRACKER_SECRET_KEY=.*$", f"TRACKER_SECRET_KEY={key}", example, flags=re.M)
    text = re.sub(r"^TRACKER_ADMIN_PASSWORD=.*$", f"TRACKER_ADMIN_PASSWORD={password}", text, flags=re.M)
    return text, password


def main(root: Path = ROOT, quiet: bool = False) -> int:
    target = root / ".env"
    if target.exists():
        return 0
    text, password = fill((root / ".env.example").read_text())
    target.write_text(text)
    if quiet:  # CI: the values stay in .env and never reach the log
        return 0
    user = re.search(r"^TRACKER_ADMIN_USERNAME=(.*)$", text, flags=re.M)
    print(f"Created .env. First sign-in: user {user.group(1) if user else 'admin'}, password {password}")
    print("(it is also in .env; the authenticator QR code appears on first sign-in)")
    return 0


if __name__ == "__main__":
    sys.exit(main(quiet="--quiet" in sys.argv))
