#!/usr/bin/env python3
"""Which parts of the repository a change touches (TT-035).

CI runs `python3 scripts/changes.py <base> <head>` and appends the output to $GITHUB_OUTPUT, so the
backend and frontend jobs run only when their folders changed. The pre-push hook uses `classify` to
spot a docs-only push. Standard library only; runs on the host's Python 3.9.
"""

import subprocess
import sys

DOCS_DIRS = ("code-docs/",)  # the vault: docs, specs and screenshots (TT-074)
DOCS_FILES = ("LICENSE",)


def is_docs(path):
    return path.endswith(".md") or path.startswith(DOCS_DIRS) or path in DOCS_FILES


def classify(paths):
    """{"backend", "frontend", "docs_only"} for a list of changed paths; None or [] means unknown."""
    if not paths:
        return {"backend": True, "frontend": True, "docs_only": False}
    code = [p for p in paths if not is_docs(p)]
    workflows = any(p.startswith(".github/") for p in code)
    return {
        "backend": workflows or any(p.startswith("backend/") for p in code),
        "frontend": workflows or any(p.startswith("frontend/") for p in code),
        "docs_only": not code,
    }


def diff(base, head):
    """The paths changed between two commits, or None when git cannot tell."""
    try:
        out = subprocess.run(
            ["git", "diff", "--name-only", f"{base}...{head}"],
            capture_output=True, text=True, check=True,
        ).stdout
    except (OSError, subprocess.CalledProcessError):
        return None
    return [line for line in out.splitlines() if line]


def main(argv):
    found = classify(diff(argv[0], argv[1]) if len(argv) == 2 else None)
    for job in ("backend", "frontend"):
        print(f"{job}={'true' if found[job] else 'false'}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
