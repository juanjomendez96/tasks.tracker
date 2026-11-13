#!/usr/bin/env python3
"""Attach the Playwright screenshots in e2e/evidence to a pull request.

The PNGs are pushed to an orphan branch (`pr-evidence`) under `pr-<number>/<sha>/`, and one PR
comment (found again by a hidden marker, so reruns update it) shows them. GitHub has no API for
uploading comment images, and in a private repository a `blob/<sha>/...?raw=true` link renders for
anyone who can read the repo. Stdlib only; needs `git` and an authenticated `gh`.

By default it posts the PNGs in e2e/evidence that were written since the commit AND are named by an
`evidence(page, "...")` call in an e2e spec file the branch changed (`git diff origin/main...<sha>`),
because the pre-push hook reruns the whole suite after the commit (TT-051). `--dir` posts every PNG in
the folder given, as the person picked them.

    python3 scripts/publish_evidence.py [--pr N] [--sha SHA] [--dir FOLDER]
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

BRANCH = "pr-evidence"
FIRST_RUN_BRANCH = "pr-evidence-first-run"  # the first-time orphan, so no local `pr-evidence` is left
MARKER = "<!-- pr-evidence -->"
BASE = "origin/main"
DEFAULT_DIR = "e2e/evidence"
# evidence(<page>, "<name>") with ", ' or a backtick; not page.evidence(...) or evidenceOf(...).
EVIDENCE_CALL = re.compile(r"(?<![\w.])evidence\(\s*[\w.]+\s*,\s*([\"'`])(.*?)\1")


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


def evidence_names(text: str) -> list[str]:
    """The screenshot names a spec file passes to `evidence()`, as `fnmatch` patterns: each `${...}`
    of a template name matches any text (TT-051)."""
    return [re.sub(r"\$\{[^}]*\}", "*", m.group(2)) for m in EVIDENCE_CALL.finditer(text)]


def changed_specs(paths: list[str]) -> list[str]:
    """The e2e spec files among a diff's paths."""
    return [p for p in paths if p.startswith("e2e/") and p.endswith(".spec.ts")]


def screenshots(source: Path, since: float | None = None, names: list[str] | None = None) -> list[str]:
    """The PNGs to post, sorted. `since` (the commit time) keeps those written at or after it, so a
    leftover of an older run is not posted as this commit's evidence (TT-043); `names` keeps those a
    changed spec makes, so the rest of the suite's screenshots are not posted (TT-051)."""
    found = sorted(p for p in source.glob("*.png"))
    if since is not None:
        found = [p for p in found if p.stat().st_mtime >= since]
    if names is not None:
        found = [p for p in found if any(fnmatch.fnmatchcase(p.stem, n) for n in names)]
    return [p.name for p in found]


def branch_names(root: Path, sha: str) -> tuple[list[str], list[str]]:
    """The spec files changed since `BASE` and the screenshot names they make, read at `sha`."""
    specs = changed_specs(run("git", "diff", "--name-only", f"{BASE}...{sha}", cwd=root).splitlines())
    names = []
    for spec in specs:
        shown = subprocess.run(["git", "show", f"{sha}:{spec}"], cwd=root, capture_output=True, text=True)
        if shown.returncode == 0:  # a spec deleted on the branch makes no screenshots
            names += evidence_names(shown.stdout)
    return specs, names


def build_comment(repo: str, ref: str, folder: str, files: list[str], sha: str, tests: str) -> str:
    """Markdown for the PR comment; `ref` is the evidence commit, so the images never change."""
    lines = [MARKER, "## Evidence", ""]
    lines.append(f"Playwright run against `{sha[:7]}`" + (f": {tests}" if tests else "."))
    lines.append("")
    for name in sorted(files):
        lines += [f"**{caption(name)}**", "", f"![{caption(name)}]({image_url(repo, ref, f'{folder}/{name}')})", ""]
    return "\n".join(lines).rstrip() + "\n"


def cleanup(root: Path, tree: Path) -> None:
    """Remove the temporary worktree and the throwaway first-time branch (TT-076)."""
    run("git", "worktree", "remove", "--force", str(tree), cwd=root, check=False)
    shutil.rmtree(tree, ignore_errors=True)
    run("git", "worktree", "prune", cwd=root, check=False)  # a failed remove must not pin the branch
    run("git", "branch", "-D", FIRST_RUN_BRANCH, cwd=root, check=False)


def sweep(root: Path) -> None:
    """Clear what earlier failed runs left (TT-076): stale worktree records and local branches that
    nothing has checked out. The remote branch is never touched."""
    run("git", "worktree", "prune", cwd=root, check=False)
    listing = run("git", "worktree", "list", "--porcelain", cwd=root, check=False)
    live = {line[len("branch refs/heads/"):] for line in listing.splitlines() if line.startswith("branch refs/heads/")}
    for name in (FIRST_RUN_BRANCH, BRANCH):
        if name in live or not run("git", "rev-parse", "--verify", "-q", f"refs/heads/{name}", cwd=root, check=False):
            continue
        print(f"Deleting the leftover local branch {name} (an earlier run failed).", file=sys.stderr)
        run("git", "branch", "-D", name, cwd=root, check=False)


def prepare_worktree(root: Path) -> Path:
    """A checkout of the evidence branch (created empty the first time), outside the project tree.
    Only `git ls-remote` exiting 2 means the branch is missing; any other failure stops (TT-076)."""
    listed = subprocess.run(["git", "ls-remote", "--exit-code", "--heads", "origin", BRANCH], cwd=root, capture_output=True)
    if listed.returncode not in (0, 2):
        sys.exit(f"Can't reach GitHub (git ls-remote exited {listed.returncode}).")
    path = Path(tempfile.mkdtemp(prefix="pr-evidence-"))
    try:
        if listed.returncode == 0:
            run("git", "fetch", "-q", "origin", BRANCH, cwd=root)
            run("git", "worktree", "add", "--detach", str(path), "FETCH_HEAD", cwd=root)
        else:
            run("git", "worktree", "add", "--detach", str(path), "HEAD", cwd=root)
            run("git", "checkout", "--orphan", FIRST_RUN_BRANCH, cwd=path)
            run("git", "rm", "-rfq", ".", cwd=path)
    except BaseException:
        cleanup(root, path)
        raise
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
    parser.add_argument("--dir", help=f"post every PNG in this folder (default: the branch's own in {DEFAULT_DIR})")
    parser.add_argument("--tests", default="", help="short test summary to show, e.g. '6 passed'")
    args = parser.parse_args()

    root = Path(run("git", "rev-parse", "--show-toplevel"))
    sweep(root)
    sha = args.sha or run("git", "rev-parse", "HEAD", cwd=root)
    if args.dir:
        source = (root / args.dir) if not Path(args.dir).is_absolute() else Path(args.dir)
        files = screenshots(source)
        if not files:
            sys.exit(f"No screenshots in {source}.")
    else:
        source = root / DEFAULT_DIR
        specs, names = branch_names(root, sha)
        since = float(run("git", "log", "-1", "--format=%ct", sha, cwd=root))
        files = screenshots(source, since=since, names=names)
        if not files:
            sys.exit(
                f"No screenshots in {source} taken since {sha[:7]} was committed by the e2e specs changed "
                f"since {BASE} ({', '.join(specs) or 'none'}). Run `make e2e evidence`, or pass --dir."
            )

    repo = run("gh", "repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner", cwd=root)
    pr = args.pr or int(run("gh", "pr", "view", "--json", "number", "-q", ".number", cwd=root))
    folder = f"pr-{pr}/{sha[:7]}"

    tree = prepare_worktree(root)
    try:
        ref = commit_and_push(root, tree, folder, source, files, f"evidence: PR #{pr} at {sha[:7]}")
    finally:
        cleanup(root, tree)
    url = upsert_comment(repo, pr, build_comment(repo, ref, folder, files, sha, args.tests))
    print(f"Posted {len(files)} screenshot(s) to PR #{pr}: {url}")


if __name__ == "__main__":
    main()
