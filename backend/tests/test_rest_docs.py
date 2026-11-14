"""TEST-TT-074-04 verifies REQ-TT-074-04: code-docs/api/rest.md is what `app.openapi()` says now."""

import re
from pathlib import Path

import pytest

from app.main import app
from app.rest_docs import render

HERE = Path(__file__).resolve()
# In the api container the vault is mounted at /app/code-docs; in a checkout it is at the root.
CANDIDATES = [HERE.parents[1] / "code-docs", HERE.parents[2] / "code-docs"]


def doc() -> Path | None:
    return next(
        (c / "api" / "rest.md" for c in CANDIDATES if (c / "api" / "rest.md").exists()), None
    )


def test_every_operation_is_described_and_the_file_is_current():
    path = doc()
    if path is None:
        pytest.skip("code-docs is not mounted here")
    text = path.read_text()
    updated = re.search(r"(?m)^updated: (\S+)$", text).group(1)
    assert text == render(app.openapi(), updated), "run `make docs-rest`"
    operations = sum(
        1
        for item in app.openapi()["paths"].values()
        for m in item
        if m in ("get", "post", "put", "patch", "delete")
    )
    assert f"{operations} operations in" in text
