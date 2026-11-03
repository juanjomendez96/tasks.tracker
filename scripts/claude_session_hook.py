#!/usr/bin/env python3
"""Record Claude Code sessions in the Tasks Tracker (TT-025, ADR-0009).

Claude Code runs this on SessionStart, SessionEnd, Stop, SubagentStart and SubagentStop (see
.claude/settings.json) with the event as JSON on stdin. A background agent (subagent) is recorded as
its own session under the session that started it (TT-027). With `--user` it runs from the user's
~/.claude/settings.json (`make install-user-hooks`): it then does nothing outside a repository that has
.tasks-tracker.json, and nothing where the project's own hook runs, so no session is recorded twice. It calls the tracker's REST API with the personal token in
TRACKER_API_TOKEN (base URL TRACKER_API_URL, default http://localhost:8000).

It must never get in Claude's way: it finishes within about 2 seconds, always exits 0, prints
nothing but its JSON answer, never opens the transcript, and never writes the token anywhere.
When it cannot record something it adds one line to ~/.claude/tasks-tracker-hook.log.
Standard library only.
"""

import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

BUDGET = 2.0  # seconds for the whole run
STARTED = time.monotonic()


def left() -> float:
    return max(0.05, BUDGET - (time.monotonic() - STARTED))


def log(event: str, session: str, reason: str) -> None:
    try:
        path = Path.home() / ".claude" / "tasks-tracker-hook.log"
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("a") as f:
            f.write(f"{datetime.now(timezone.utc).isoformat()} {event} {session or '-'} {reason}\n")
    except OSError:
        pass


class Failed(Exception):
    """A call the tracker refused or never answered; the message is safe to log."""


def call(method: str, path: str, body=None):
    base = os.environ.get("TRACKER_API_URL", "http://localhost:8000").rstrip("/")
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(base + path, data=data, method=method)
    request.add_header("Authorization", "Bearer " + os.environ["TRACKER_API_TOKEN"])
    if data is not None:
        request.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(request, timeout=left()) as response:
            raw = response.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raise Failed(f"HTTP {e.code} from {method} {path}") from None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        reason = getattr(e, "reason", e)
        raise Failed(f"tracker not reachable at {base} ({type(reason).__name__})") from None


def git(cwd: str, *args: str):
    try:
        done = subprocess.run(
            ["git", "-C", cwd, *args],
            capture_output=True,
            text=True,
            timeout=min(0.5, left()),
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    value = done.stdout.strip()
    return value if done.returncode == 0 and value and value != "HEAD" else None


def marker(event: dict):
    """The .tasks-tracker.json that applies: in the project directory or the event's cwd, else in
    the main repository of a git worktree (an older branch may not have the file, TT-027)."""
    places = [os.environ.get("CLAUDE_PROJECT_DIR"), event.get("cwd")]
    places = [p for p in places if p] or [os.getcwd()]
    for place in [p for p in places if p]:
        if Path(place, ".tasks-tracker.json").is_file():
            return Path(place, ".tasks-tracker.json")
    for place in [p for p in places if p]:
        common = git(place, "rev-parse", "--path-format=absolute", "--git-common-dir")
        if common and Path(common).parent.joinpath(".tasks-tracker.json").is_file():
            return Path(common).parent / ".tasks-tracker.json"
    return None


def project_hook_runs() -> bool:
    """Does the project's own .claude/settings.json already run this hook?"""
    root = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
    try:
        return "claude_session_hook.py" in Path(root, ".claude", "settings.json").read_text()
    except OSError:
        return False


def project_id(event: dict):
    """The project named in .tasks-tracker.json, if the tracker knows it."""
    path = marker(event)
    if path is None:
        return None
    try:
        slug = json.loads(path.read_text()).get("project")
    except (OSError, ValueError, AttributeError):
        return None
    if not slug:
        return None
    for project in call("GET", "/api/projects") or []:
        if project.get("slug") == slug or str(project.get("id")) == str(slug):
            return project["id"]
    return None


def start(event: dict) -> None:
    session = event["session_id"]
    cwd = event.get("cwd") or os.getcwd()
    body = {
        "external_session_id": session,
        "cwd": cwd,
        "transcript_path": event.get("transcript_path"),  # the path only; never opened
        "start_source": event.get("source"),
        "model": event.get("model"),
        "git_branch": git(cwd, "rev-parse", "--abbrev-ref", "HEAD"),
        "git_commit": git(cwd, "rev-parse", "--short", "HEAD"),
        "claude_code_version": os.environ.get("CLAUDE_CODE_VERSION") or None,
    }
    project = project_id(event)
    if project is not None:
        try:
            call("POST", "/api/sessions", {**body, "project_id": project})
        except Failed as e:
            log("SessionStart", session, f"{e}; recorded without a project")
            call("POST", "/api/sessions", body)
    else:
        call("POST", "/api/sessions", body)
    context = (
        f"Tasks Tracker session id: {session} (this Claude Code session). Use it as `session` "
        "with the tasks-tracker MCP tools log_session_note, link_task_to_session and "
        "end_session. Tasks you create, change or comment on are linked to it automatically."
    )
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": context}}))


def where(cwd: str) -> dict:
    return {
        "cwd": cwd,
        "git_branch": git(cwd, "rev-parse", "--abbrev-ref", "HEAD"),
        "git_commit": git(cwd, "rev-parse", "--short", "HEAD"),
    }


def agent_start(event: dict) -> None:
    """A background agent: its own session, under the session that started it (TT-027)."""
    cwd = event.get("cwd") or os.getcwd()
    call(
        "POST",
        "/api/sessions",
        {
            "external_session_id": event["agent_id"],
            "parent_session_id": event["session_id"],
            "agent_type": event.get("agent_type") or None,
            "start_source": "subagent",
            "claude_code_version": os.environ.get("CLAUDE_CODE_VERSION") or None,
            **where(cwd),
        },
    )


def agent_stop(event: dict) -> None:
    """Where the agent finished; its final message is never read or sent (paths only)."""
    body = {"reason": "subagent_stop", "transcript_path": event.get("agent_transcript_path")}
    body.update(where(event.get("cwd") or os.getcwd()))
    call("POST", f"/api/sessions/{event['agent_id']}/end", body)


def main() -> None:
    try:
        event = json.loads(sys.stdin.read())
        name, session = event["hook_event_name"], event["session_id"]
    except (ValueError, KeyError, TypeError):
        log("?", "-", "could not read the hook event from stdin")
        return
    if "--user" in sys.argv[1:] and (project_hook_runs() or marker(event) is None):
        return  # the project's hook records it, or this is not a tracked repository
    if not os.environ.get("TRACKER_API_TOKEN"):
        log(name, session, "TRACKER_API_TOKEN is not set: run `make doctor`")
        return
    try:
        if name == "SessionStart":
            start(event)
        elif name == "SessionEnd":
            call("POST", f"/api/sessions/{session}/end", {"reason": event.get("reason")})
        elif name == "Stop":
            call("POST", f"/api/sessions/{session}/activity")
        elif name == "SubagentStart" and event.get("agent_id"):
            agent_start(event)
        elif name == "SubagentStop" and event.get("agent_id"):
            agent_stop(event)
    except Failed as e:
        log(name, session, str(e))


if __name__ == "__main__":
    try:
        main()
    except BaseException as e:  # noqa: BLE001 - never break Claude Code
        log("?", "-", f"unexpected {type(e).__name__}")
    sys.exit(0)
