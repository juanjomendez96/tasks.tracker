#!/usr/bin/env python3
"""Compute the next semantic version from Conventional Commits since the last tag.

  fix:   -> patch
  feat:  -> minor
  feat!: (or any type with `!`, or a `BREAKING CHANGE:` footer) -> major
  anything else (docs:, chore:, test:, ...) -> no release

With no existing `v*` tag the base version is 0.0.0, so a first `feat:` releases v0.1.0.
Prints JSON and, when GITHUB_OUTPUT is set, writes bump/version/tag/previous for the workflow.
"""
import json
import os
import re
import subprocess
import sys

ORDER = {"patch": 1, "minor": 2, "major": 3}
SUBJECT = re.compile(r"^(?P<type>[A-Za-z]+)(\([^)]*\))?(?P<bang>!)?:\s+\S")
BREAKING_FOOTER = re.compile(r"^BREAKING[ -]CHANGE:", re.M)


def bump_for(subject, body=""):
    """Return 'major', 'minor', 'patch' or None for one commit."""
    m = SUBJECT.match(subject.strip())
    if not m:
        return None
    if m.group("bang") or BREAKING_FOOTER.search(body):
        return "major"
    kind = m.group("type").lower()
    if kind == "feat":
        return "minor"
    if kind == "fix":
        return "patch"
    return None


def highest(bumps):
    bumps = [b for b in bumps if b]
    return max(bumps, key=ORDER.get) if bumps else None


def apply_bump(version, bump):
    major, minor, patch = (int(x) for x in version.split("."))
    if bump == "major":
        return f"{major + 1}.0.0"
    if bump == "minor":
        return f"{major}.{minor + 1}.0"
    if bump == "patch":
        return f"{major}.{minor}.{patch + 1}"
    return version


def git(*args):
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def latest_tag():
    try:
        return git("describe", "--tags", "--abbrev=0", "--match", "v[0-9]*.[0-9]*.[0-9]*").strip()
    except subprocess.CalledProcessError:
        return None


def commits_since(tag):
    rng = f"{tag}..HEAD" if tag else "HEAD"
    raw = git("log", "--no-merges", "--format=%s%x1f%b%x1e", rng)
    out = []
    for entry in raw.split("\x1e"):
        entry = entry.strip("\n")
        if not entry:
            continue
        subject, _, body = entry.partition("\x1f")
        out.append((subject, body))
    return out


def main():
    tag = latest_tag()
    base = tag[1:] if tag else "0.0.0"
    commits = [c for c in commits_since(tag) if not c[0].startswith("chore(release)")]
    bump = highest(bump_for(s, b) for s, b in commits)
    version = apply_bump(base, bump)
    result = {
        "previous": tag or "",
        "bump": bump or "",
        "version": version if bump else "",
        "tag": f"v{version}" if bump else "",
    }
    print(json.dumps(result))
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            for k, v in result.items():
                f.write(f"{k}={v}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
