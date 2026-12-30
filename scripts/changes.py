#!/usr/bin/env python3
"""Identify docs-only pushes for the local pre-push hook (TT-079)."""

DOCS_DIRS = ("code-docs/",)  # the vault: docs, specs and screenshots (TT-074)
DOCS_FILES = ("LICENSE",)


def is_docs(path):
    return path.endswith(".md") or path.startswith(DOCS_DIRS) or path in DOCS_FILES


def docs_only(paths):
    """Whether known changed paths contain documentation only."""
    return bool(paths) and all(is_docs(path) for path in paths)
