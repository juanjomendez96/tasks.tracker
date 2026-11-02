#!/usr/bin/env python3
"""Write one version into every file of this repo that carries it.

  set_version.py 0.1.0 [--root .]

The backend (pyproject.toml) and the frontend (package.json and its lockfile) share one version,
so a release bumps all of them together. Files already at that version are left untouched.
"""
import argparse
import json
import re
import sys
from pathlib import Path

VERSION = re.compile(r"^\d+\.\d+\.\d+$")
PYPROJECT_VERSION = re.compile(r'(?m)^(version\s*=\s*)"[^"]*"')


def set_pyproject(text, version):
    """Replace the first top-level `version = "..."` (the [project] table comes first)."""
    new, count = PYPROJECT_VERSION.subn(lambda m: f'{m.group(1)}"{version}"', text, count=1)
    if not count:
        raise ValueError("no `version = ...` line found in pyproject.toml")
    return new


def set_package_json(text, version):
    """Set `version` in package.json, and in the lockfile's root package entry if present."""
    data = json.loads(text)
    data["version"] = version
    root = data.get("packages", {}).get("")
    if root is not None:
        root["version"] = version
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


TARGETS = [
    ("backend/pyproject.toml", set_pyproject),
    ("frontend/package.json", set_package_json),
    ("frontend/package-lock.json", set_package_json),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("version")
    ap.add_argument("--root", default=".")
    args = ap.parse_args()
    if not VERSION.match(args.version):
        print(f"not a version like 1.2.3: {args.version!r}", file=sys.stderr)
        return 2

    found = 0
    for rel, setter in TARGETS:
        path = Path(args.root) / rel
        if not path.exists():
            continue
        found += 1
        old = path.read_text()
        new = setter(old, args.version)
        if new != old:
            path.write_text(new)
            print(f"updated {rel}")
    if not found:
        print("no versioned files found under --root", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
