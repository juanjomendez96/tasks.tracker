#!/usr/bin/env python3
"""`make doctor`: is Claude connected to the Tasks Tracker? (TT-025)

Checks, each with how to fix it, never printing the token:
  1. TRACKER_API_TOKEN is set,
  2. the API answers at TRACKER_API_URL (default http://localhost:8000),
  3. the token is accepted,
  4. the Claude Code session hooks are configured in .claude/settings.json (five events),
  5. whether the user-level copy is installed (`make install-user-hooks`, TT-027): optional, so it
     is reported as `info`, never a failure.
Exits 0 when the first four pass, 1 otherwise. Standard library only.
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

HOOK = "claude_session_hook.py"
EVENTS = ("SessionStart", "SessionEnd", "Stop", "SubagentStart", "SubagentStop")


def report(ok: bool, what: str, fix: str = "") -> bool:
    print(f"{'ok  ' if ok else 'FAIL'}  {what}" + ("" if ok or not fix else f"\n      fix: {fix}"))
    return ok


def check_api(url: str, token: str) -> tuple[bool, bool]:
    """(reachable, accepted)"""
    request = urllib.request.Request(url + "/api/projects")
    request.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(request, timeout=3):
            return True, True
    except urllib.error.HTTPError as e:
        return True, e.code not in (401, 403)
    except (urllib.error.URLError, TimeoutError, OSError):
        return False, False


def hooks_configured(root: Path) -> bool:
    return hooks_in(root / ".claude" / "settings.json")


def hooks_in(path: Path) -> bool:
    try:
        settings = json.loads(path.read_text())
        hooks = settings.get("hooks", {})
        return all(
            any(HOOK in h.get("command", "") for group in hooks.get(e, []) for h in group.get("hooks", []))
            for e in EVENTS
        )
    except (OSError, ValueError, AttributeError):
        return False


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    parser.add_argument("--home", default=str(Path.home()))
    args = parser.parse_args(argv)
    url = os.environ.get("TRACKER_API_URL", "http://localhost:8000").rstrip("/")
    token = os.environ.get("TRACKER_API_TOKEN", "")

    results = [
        report(
            bool(token),
            "TRACKER_API_TOKEN is set" if token else "TRACKER_API_TOKEN is not set",
            "sign in, create a personal token under Security, then add "
            "`export TRACKER_API_TOKEN=...` to your shell profile and restart Claude Code",
        )
    ]
    reachable, accepted = check_api(url, token) if token else (False, False)
    if token:
        results.append(report(reachable, f"tracker API reachable at {url}" if reachable else f"tracker API not reachable at {url}", "start it with `make up` (or set TRACKER_API_URL)"))
        results.append(report(accepted, "token accepted" if accepted else "token rejected by the tracker", "the token may be revoked or its account disabled: make a new one under Security"))
    else:
        results.append(report(False, "tracker API not checked (no token)"))
        results.append(report(False, "token not checked (no token)"))
    results.append(
        report(
            hooks_configured(Path(args.root)),
            "Claude Code session hooks configured in .claude/settings.json"
            if hooks_configured(Path(args.root))
            else "Claude Code session hooks missing from .claude/settings.json",
            f"add {', '.join(EVENTS)} hooks running scripts/{HOOK}",
        )
    )
    if hooks_in(Path(args.home) / ".claude" / "settings.json"):
        report(True, "user-level session hook installed (sessions in any worktree are recorded)")
    else:
        print(
            "info  user-level session hook not installed: worktrees of branches older than this"
            " one record nothing; run `make install-user-hooks`"
        )
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
