#!/usr/bin/env python3
"""`make install-user-hooks`: add the Claude session hook to ~/.claude/settings.json (TT-027).

The user-level copy runs `scripts/claude_session_hook.py --user` (absolute path to this checkout) for
SessionStart, SessionEnd, Stop, SubagentStart and SubagentStop. In `--user` mode the hook does nothing
outside a repository with `.tasks-tracker.json` and nothing where the project's own hook runs, so it
only fills the gap of worktrees whose branch has no hooks. Every other setting and hook is kept, a
backup is written before the first change, and running it again changes nothing. Stdlib only.
"""

import argparse
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

EVENTS = ("SessionStart", "SessionEnd", "Stop", "SubagentStart", "SubagentStop")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--home", default=str(Path.home()))
    parser.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    args = parser.parse_args(argv)
    hook = Path(args.root).resolve() / "scripts" / "claude_session_hook.py"
    command = f'python3 "{hook}" --user'
    path = Path(args.home) / ".claude" / "settings.json"
    try:
        settings = json.loads(path.read_text()) if path.exists() else {}
    except ValueError:
        print(f"{path} is not valid JSON: fix it first; nothing was changed", file=sys.stderr)
        return 1
    hooks = settings.setdefault("hooks", {})
    added = []
    for event in EVENTS:
        groups = hooks.setdefault(event, [])
        if any(h.get("command") == command for g in groups for h in g.get("hooks", [])):
            continue
        groups.append({"hooks": [{"type": "command", "command": command, "timeout": 5}]})
        added.append(event)
    if not added:
        print(f"already installed in {path}")
        return 0
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        backup = path.with_name(f"settings.json.bak-{datetime.now().strftime('%Y%m%d%H%M%S')}")
        shutil.copy2(path, backup)
        print(f"backup: {backup}")
    path.write_text(json.dumps(settings, indent=2) + "\n")
    print(f"added the session hook for {', '.join(added)} to {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
