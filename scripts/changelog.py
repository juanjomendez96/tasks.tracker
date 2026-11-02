#!/usr/bin/env python3
"""Add a release entry to CHANGELOG.md from the commits since the previous tag.

Each entry has the version, date, a one-line summary and the commits grouped as Breaking changes,
Features, Bug fixes and Other changes. Every line carries the commit id (linked) and the PR number
(linked) when the subject ends with `(#123)`, which is how squash merges are titled.

  changelog.py --version 0.2.0 --previous v0.1.0 --repo owner/name [--notes-out notes.md]

Running it twice for the same version changes nothing.
"""
import argparse
import re
import subprocess
import sys
from datetime import date as _date
from pathlib import Path

from next_version import BREAKING_FOOTER, SUBJECT

HEADER = (
    "# Changelog\n\n"
    "All notable changes to this project are documented here. Entries are generated on release from\n"
    "Conventional Commits: `fix:` is a patch, `feat:` a minor and `feat!:` a major release.\n"
)
SECTIONS = [("breaking", "Breaking changes"), ("feat", "Features"), ("fix", "Bug fixes"), ("other", "Other changes")]
PR_SUFFIX = re.compile(r"\s*\(#(\d+)\)\s*$")


def classify(subject, body):
    """Return (section, scope, text) for one commit."""
    m = SUBJECT.match(subject)
    if not m:
        return "other", "", subject.strip()
    kind = m.group("type").lower()
    scope = ""
    sm = re.match(r"^[A-Za-z]+\(([^)]*)\)", subject)
    if sm:
        scope = sm.group(1)
    text = subject.split(":", 1)[1].strip()
    if m.group("bang") or BREAKING_FOOTER.search(body):
        return "breaking", scope, text
    if kind == "feat":
        return "feat", scope, text
    if kind == "fix":
        return "fix", scope, text
    return "other", scope, text


def read_commits(previous):
    rng = f"{previous}..HEAD" if previous else "HEAD"
    raw = subprocess.run(
        ["git", "log", "--no-merges", "--format=%H%x1f%an%x1f%ad%x1f%s%x1f%b%x1e", "--date=short", rng],
        check=True, capture_output=True, text=True,
    ).stdout
    commits = []
    for entry in raw.split("\x1e"):
        entry = entry.strip("\n")
        if not entry:
            continue
        sha, author, day, subject, body = (entry.split("\x1f") + [""])[:5]
        if subject.startswith("chore(release)"):
            continue
        commits.append({"sha": sha, "author": author, "date": day, "subject": subject, "body": body})
    return commits


def line_for(commit, repo):
    section, scope, text = classify(commit["subject"], commit["body"])
    pr = PR_SUFFIX.search(text)
    pr_ref = ""
    if pr:
        text = PR_SUFFIX.sub("", text)
        pr_ref = f" ([#{pr.group(1)}](https://github.com/{repo}/pull/{pr.group(1)}))"
    sha = commit["sha"]
    prefix = f"**{scope}:** " if scope else ""
    return section, (
        f"- {prefix}{text} ([`{sha[:7]}`](https://github.com/{repo}/commit/{sha}))"
        f"{pr_ref} - {commit['author']}, {commit['date']}"
    )


def plural(n, word):
    return f"{n} {word}{'' if n == 1 else 's'}"


def render(version, previous, day, repo, commits):
    groups = {key: [] for key, _ in SECTIONS}
    for c in commits:
        section, line = line_for(c, repo)
        groups[section].append(line)
    if previous:
        link = f"https://github.com/{repo}/compare/{previous}...v{version}"
    else:
        link = f"https://github.com/{repo}/releases/tag/v{version}"
    counts = [
        (len(groups["breaking"]), "breaking change", "breaking changes"),
        (len(groups["feat"]), "feature", "features"),
        (len(groups["fix"]), "fix", "fixes"),
        (len(groups["other"]), "other change", "other changes"),
    ]
    parts = [f"{n} {one if n == 1 else many}" for n, one, many in counts if n]
    out = [f"## [{version}]({link}) - {day}", "", f"{plural(len(commits), 'commit')}: " + ", ".join(parts) + ".", ""]
    for key, title in SECTIONS:
        if groups[key]:
            out += [f"### {title}", ""] + groups[key] + [""]
    return "\n".join(out).rstrip("\n") + "\n"


def insert(changelog, entry, version):
    if f"## [{version}]" in changelog:
        return changelog
    if not changelog.strip():
        changelog = HEADER
    idx = changelog.find("\n## [")
    if idx == -1:
        return changelog.rstrip("\n") + "\n\n" + entry
    return changelog[: idx + 1] + entry + "\n" + changelog[idx + 1:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", required=True)
    ap.add_argument("--previous", default="")
    ap.add_argument("--repo", required=True)
    ap.add_argument("--file", default="CHANGELOG.md")
    ap.add_argument("--date", default=_date.today().isoformat())
    ap.add_argument("--notes-out", default="")
    args = ap.parse_args()

    entry = render(args.version, args.previous, args.date, args.repo, read_commits(args.previous))
    path = Path(args.file)
    path.write_text(insert(path.read_text() if path.exists() else "", entry, args.version))
    if args.notes_out:
        Path(args.notes_out).write_text(entry)
    print(entry)
    return 0


if __name__ == "__main__":
    sys.exit(main())
