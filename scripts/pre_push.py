#!/usr/bin/env python3
"""The pre-push hook (TT-035): the fast checks, then the browser tests, against this checkout's stack.

Installed with `make install-git-hooks` (`.githooks/pre-push` runs this file). Git passes the pushed
refs on stdin. Nothing runs for deletions, tags, `main` and `pr-evidence`; a docs-only push runs the
unit tests; anything else starts this checkout's compose stack if it is down, then ruff, typecheck,
the unit tests and `make e2e` (skip e2e with SKIP_E2E=1, everything with `git push --no-verify`).
Standard library only; runs on the host's Python 3.9.
"""

import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from typing import NamedTuple

sys.path.insert(0, str(Path(__file__).resolve().parent))
import changes  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ZERO = "0" * 40
SKIPPED = ("refs/heads/main", "refs/heads/pr-evidence")
PORT_DEFAULTS = {"WEB_PORT": "5173", "API_PORT": "8000", "DB_PORT": "5432"}
HEALTH_WAIT = 180  # seconds
# What `git rev-parse --local-env-vars` prints; the steps never inherit them (TT-042).
GIT_LOCAL_VARS = (
    "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT",
    "GIT_OBJECT_DIRECTORY", "GIT_DIR", "GIT_WORK_TREE", "GIT_IMPLICIT_WORK_TREE", "GIT_GRAFT_FILE",
    "GIT_INDEX_FILE", "GIT_NO_REPLACE_OBJECTS", "GIT_REPLACE_REF_BASE", "GIT_PREFIX",
    "GIT_SHALLOW_FILE", "GIT_COMMON_DIR",
)
EXEC = ["docker", "compose", "exec", "-T"]
COMMANDS = {
    "lint": [
        EXEC + ["api", "ruff", "check", "app", "tests", "alembic"],
        EXEC + ["api", "ruff", "format", "--check", "app", "tests", "alembic"],
    ],
    "typecheck": [["make", "typecheck"]],  # the frontend and e2e/ (TT-049)
    "unit": [[sys.executable, "-m", "unittest", "discover", "-s", "tests"]],
    "e2e": [["make", "e2e"]],
}


class Update(NamedTuple):
    local_ref: str
    local_sha: str
    remote_ref: str
    remote_sha: str


class Refuse(Exception):
    """The push must not go ahead as it is."""


class GitError(Exception):
    pass


def parse(text):
    return [Update(*line.split()) for line in text.splitlines() if line.strip()]


def plan(updates, head, changed, env):
    """The steps to run for these refs: [] for nothing; raises Refuse."""
    todo = [
        u for u in updates
        if u.local_sha != ZERO
        and u.remote_ref.startswith("refs/heads/")
        and u.remote_ref not in SKIPPED
        and u.local_sha != u.remote_sha
    ]
    if not todo:
        return []
    for u in todo:
        if u.local_sha != head:
            branch = u.remote_ref[len("refs/heads/"):]
            raise Refuse(
                f"{branch} is not what this checkout has checked out, so its tests would run against "
                f"another tree. Push it from the worktree that has {branch} checked out "
                "(or skip the hook with git push --no-verify)."
            )
    paths = []
    for u in todo:
        found = changed(u)
        if found is None:
            paths = None
            break
        paths += found
    if paths and changes.classify(paths)["docs_only"]:
        return ["unit"]
    steps = ["stack", "lint", "typecheck", "unit"]
    return steps if env.get("SKIP_E2E") == "1" else steps + ["e2e"]


def git(*args):
    try:
        return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError) as exc:
        raise GitError(args) from exc


def changed_paths(u, git=git):
    """Files the push changes: since the remote's commit, or since main for a new branch."""
    try:
        base = u.remote_sha
        if base == ZERO:
            base = git("merge-base", "origin/main", u.local_sha).strip()
        out = git("diff", "--name-only", base, u.local_sha)
    except GitError:
        return None
    return [line for line in out.splitlines() if line]


def ports(root, environ):
    """The stack's host ports: the environment, else .env (only these keys), else the defaults."""
    try:
        lines = (root / ".env").read_text().splitlines()
    except OSError:
        lines = []
    found = {}
    for name, default in PORT_DEFAULTS.items():
        from_file = next((ln.split("=", 1)[1].strip() for ln in lines if ln.startswith(f"{name}=")), "")
        found[name] = environ.get(name) or from_file or default
    return found


def step_env(environ):
    """The environment for a step: everything except git's local variables (TT-042).

    Git exports some of them (GIT_DIR, ...) to hooks; a step's own `git -C <dir>` would obey them.
    """
    return {k: v for k, v in environ.items() if k not in GIT_LOCAL_VARS}


def runner(cmd, capture=False):
    env = step_env(os.environ)
    done = subprocess.run(cmd, cwd=ROOT, capture_output=capture, text=True, env=env)
    return done.returncode, done.stdout if capture else ""


def healthy(url, wait=HEALTH_WAIT):
    end = time.monotonic() + wait
    while time.monotonic() < end:
        try:
            with urllib.request.urlopen(url, timeout=3) as r:
                if r.status == 200:
                    return True
        except OSError:
            pass
        time.sleep(2)
    return False


def run(steps, runner, ports, health, out):
    def say(text):
        print(text, file=out, flush=True)

    for step in steps:
        say(f"pre-push: {step}")
        if step == "stack":
            _, running = runner(["docker", "compose", "ps", "--status", "running", "--services"], capture=True)
            if not {"api", "web"} <= set(running.split()):
                say("pre-push: this checkout's stack is not running; starting it (make up)")
                runner(["make", "up"])
            if not health(f"http://localhost:{ports['API_PORT']}/health"):
                say(
                    "pre-push: this checkout's stack did not come up. If another stack uses its ports, "
                    "give this one its own in .env: WEB_PORT={WEB_PORT}, API_PORT={API_PORT}, "
                    "DB_PORT={DB_PORT} (see README, 'Ports and a second stack').".format(**ports)
                )
                return 1
            continue
        for cmd in COMMANDS[step]:
            code, _ = runner(cmd)
            if code != 0:
                say(f"pre-push: {step} failed ({' '.join(cmd)}); the push is stopped.")
                if step == "e2e":
                    say("pre-push: Playwright output: e2e/test-results (npx playwright show-trace <trace.zip>)")
                say("pre-push: fix it, or push with SKIP_E2E=1 (no browser tests) or --no-verify (nothing).")
                return 1
    if steps:
        say("pre-push: all checks passed")
    return 0


def main():
    try:
        head = git("rev-parse", "HEAD").strip()
        steps = plan(parse(sys.stdin.read()), head, changed_paths, os.environ)
    except Refuse as exc:
        print(f"pre-push: {exc}", file=sys.stderr)
        return 1
    return run(steps, runner, ports(ROOT, os.environ), healthy, sys.stdout)


if __name__ == "__main__":
    sys.exit(main())
