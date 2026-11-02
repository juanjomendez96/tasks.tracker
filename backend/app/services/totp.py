"""TOTP (RFC 6238) helpers: the enrolment URI and its QR code, generated on this server."""

import hmac
import io
import re
from datetime import datetime

import pyotp
import segno

ISSUER = "Tasks Tracker"


def otpauth_uri(username: str, secret: str) -> str:
    return pyotp.TOTP(secret).provisioning_uri(name=username, issuer_name=ISSUER)


def qr_svg(uri: str) -> str:
    """An inline SVG of the QR code (no image library, no third-party service)."""
    out = io.BytesIO()
    segno.make(uri, error="m").save(out, kind="svg", scale=5, border=2, xmldecl=False, nl=False)
    return out.getvalue().decode()


def qr_terminal(uri: str) -> str:
    out = io.StringIO()
    segno.make(uri, error="m").terminal(out=out, compact=True)
    return out.getvalue()


def verify(secret: str, code: str, now: datetime, last_step: int | None) -> int | None:
    """The 30 s time step `code` belongs to, or None.

    Accepts the current step and one either side (clock drift). A step that is not later than
    `last_step`, the last one accepted for this credential, is refused: a code works once.
    """
    code = code.strip().replace(" ", "")
    if not re.fullmatch(r"\d{6}", code):
        return None
    totp = pyotp.TOTP(secret)
    current = totp.timecode(now)
    for step in (current, current - 1, current + 1):
        if last_step is not None and step <= last_step:
            continue
        if hmac.compare_digest(totp.at(step * totp.interval), code):
            return step
    return None
