"""TT-075: no import cycles between service modules."""

import pkgutil
import subprocess
import sys

import pytest

from app import services

MODULES = sorted(m.name for m in pkgutil.iter_modules(services.__path__))


@pytest.mark.parametrize("name", MODULES)
def test_service_module_imports_alone(name):
    """TEST-TT-075-01 verifies REQ-TT-075-01."""
    done = subprocess.run(
        [sys.executable, "-c", f"import app.services.{name}"],
        check=False,
        capture_output=True,
        text=True,
    )
    assert done.returncode == 0, done.stderr[-600:]


def test_username_is_normalised():
    """TEST-TT-075-02 verifies REQ-TT-075-02."""
    from app.services.usernames import normalize_username

    assert normalize_username("  Ana.Lopez ") == "ana.lopez"
