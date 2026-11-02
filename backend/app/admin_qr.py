"""Print the enrolment QR code for TRACKER_ADMIN_TOTP_SECRET in the terminal (`make admin-qr`).

Stores nothing, logs nothing and never touches the database.
"""

import sys

from app.config import settings
from app.services import totp


def render() -> str:
    secret = settings.tracker_admin_totp_secret.strip().replace(" ", "")
    username = settings.tracker_admin_username.strip().lower()
    if not secret or not username:
        raise SystemExit(
            "Set TRACKER_ADMIN_USERNAME and TRACKER_ADMIN_TOTP_SECRET in .env first "
            '(a base32 secret, e.g. from: python3 -c "import pyotp; print(pyotp.random_base32())").'
        )
    uri = totp.otpauth_uri(username, secret)
    return f"{totp.qr_terminal(uri)}\nScan this with an authenticator app, or enter the secret by hand.\n"


if __name__ == "__main__":
    sys.stdout.write(render())
