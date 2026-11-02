"""TOTP (RFC 6238) helpers: the enrolment URI and its QR code, generated on this server."""

import io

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
