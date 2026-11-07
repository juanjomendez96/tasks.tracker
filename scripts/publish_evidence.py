#!/usr/bin/env python3
"""Attach the Playwright screenshots in e2e/evidence to a pull request.

The PNGs are pushed to an orphan branch (`pr-evidence`) under `pr-<number>/<sha>/`, and one PR
comment (found again by a hidden marker, so reruns update it) shows them. GitHub has no API for
uploading comment images, and in a private repository a `blob/<sha>/...?raw=true` link renders for
anyone who can read the repo. Stdlib only; needs `git` and an authenticated `gh`.

    python3 scripts/publish_evidence.py [--pr N] [--sha SHA] [--dir e2e/evidence]
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

BRANCH = "pr-evidence"
MARKER = "<!-- pr-evidence -->"


def run(*cmd: str, cwd: Path | None = None, check: bool = True) -> str:
    done = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and done.returncode != 0:
        sys.exit(f"{' '.join(cmd)}\n{done.stderr.strip() or done.stdout.strip()}")
    return done.stdout.strip()


def caption(filename: str) -> str:
    """`task-dialog-read-only.png` -> `Task dialog read only`."""
    words = re.sub(r"[-_]+", " ", Path(filename).stem).strip()
    return words[:1].upper() + words[1:]


def image_url(repo: str, ref: str, path: str) -> str:
    return f"https://github.com/{repo}/blob/{ref}/{path}?raw=true"


def fresh(source: Path, since: float) -> list[str]:
    """The PNGs written at or after `since` (the commit time): a screenshot left by an older run, or
    by a test that no longer exists, is not posted as this commit's evidence (TT-043)."""
    return sorted(p.name for p in source.glob("*.png") if p.stat().st_mtime >= since)


def build_comment(repo: str, ref: str, folder: str, files: list[str], sha: str, tests: str) -> str:
    """Markdown for the PR comment; `ref` is the evidence commit, so the images never change."""
    lines = [MARKER, "## Evidence", ""]
    lines.append(f"Playwright run against `{sha[:7]}`" + (f": {tests}" if tests else "."))
    lines.append("")
    for name in sorted(files):
        lines += [f"**{caption(name)}**", "", f"![{caption(name)}]({image_url(repo, ref, f'{folder}/{name}')})", ""]
    return "\n".join(lines).rstrip() + "\n"


def prepare_worktree(root: Path) -> Path:
    """A checkout of the evidence branch (created empty the first time), outside the project tree."""
    path = Path(tempfile.mkdtemp(prefix="pr-evidence-"))
    listed = subprocess.run(["git", "ls-remote", "--exit-code", "--heads", "origin", BRANCH], cwd=root, capture_output=True)
    have_remote = listed.returncode == 0
    if have_remote:
        run("git", "fetch", "-q", "origin", BRANCH, cwd=root)
        run("git", "worktree", "add", "--detach", str(path), "FETCH_HEAD", cwd=root)
    else:
        run("git", "worktree", "add", "--detach", str(path), "HEAD", cwd=root)
        run("git", "checkout", "--orphan", BRANCH, cwd=path)
        run("git", "rm", "-rfq", ".", cwd=path)
    return path


def commit_and_push(root: Path, tree: Path, folder: str, source: Path, files: list[str], message: str) -> str:
    target = tree / folder
    shutil.rmtree(target, ignore_errors=True)
    target.mkdir(parents=True)
    for name in files:
        shutil.copy(source / name, target / name)
    run("git", "add", "-A", folder, cwd=tree)
    identity = []
    if not run("git", "config", "user.email", cwd=tree, check=False):
        identity = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"]
    run("git", *identity, "commit", "-q", "--allow-empty", "-m", message, cwd=tree)
    run("git", "push", "-q", "origin", f"HEAD:refs/heads/{BRANCH}", cwd=tree)
    return run("git", "rev-parse", "HEAD", cwd=tree)


def upsert_comment(repo: str, pr: int, body: str) -> str:
    comments = json.loads(run("gh", "api", f"repos/{repo}/issues/{pr}/comments", "--paginate"))
    existing = next((c for c in comments if MARKER in (c.get("body") or "")), None)
    if existing:
        out = run("gh", "api", "-X", "PATCH", f"repos/{repo}/issues/comments/{existing['id']}", "-f", f"body={body}")
    else:
        out = run("gh", "api", "-X", "POST", f"repos/{repo}/issues/{pr}/comments", "-f", f"body={body}")
    return json.loads(out)["html_url"]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--pr", type=int, help="pull request number (default: the current branch's PR)")
    parser.add_argument("--sha", help="commit the evidence belongs to (default: HEAD)")
    parser.add_argument("--dir", default="e2e/evidence", help="folder with the PNG screenshots")
    parser.add_argument("--tests", default="", help="short test summary to show, e.g. '6 passed'")
    args = parser.parse_args()

    root = Path(run("git", "rev-parse", "--show-toplevel"))
    source = (root / args.dir) if not Path(args.dir).is_absolute() else Path(args.dir)
    sha = args.sha or run("git", "rev-parse", "HEAD", cwd=root)
    # The pre-push hook has just run the suite on this commit: post its screenshots, not older ones.
    files = fresh(source, since=float(run("git", "log", "-1", "--format=%ct", sha, cwd=root)))
    if not files:
        sys.exit(f"No screenshots in {source} taken since {sha[:7]} was committed. Run `make e2e evidence`.")

    repo = run("gh", "repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner", cwd=root)
    pr = args.pr or int(run("gh", "pr", "view", "--json", "number", "-q", ".number", cwd=root))
    folder = f"pr-{pr}/{sha[:7]}"

    tree = prepare_worktree(root)
    try:
        ref = commit_and_push(root, tree, folder, source, files, f"evidence: PR #{pr} at {sha[:7]}")
    finally:
        run("git", "worktree", "remove", "--force", str(tree), cwd=root, check=False)
    url = upsert_comment(repo, pr, build_comment(repo, ref, folder, files, sha, args.tests))
    print(f"Posted {len(files)} screenshot(s) to PR #{pr}: {url}")


if __name__ == "__main__":
    main()
