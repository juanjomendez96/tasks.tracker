"""TT-027: `make install-user-hooks` adds the session hook to ~/.claude/settings.json, safely."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INSTALL = ROOT / "scripts" / "install_user_hooks.py"
EVENTS = ("SessionStart", "SessionEnd", "Stop", "SubagentStart", "SubagentStop")


class InstallUserHooks(unittest.TestCase):
    def setUp(self):
        self.home = Path(tempfile.mkdtemp())
        self.settings = self.home / ".claude" / "settings.json"

    def install(self):
        return subprocess.run(
            [sys.executable, str(INSTALL), "--home", str(self.home), "--root", str(ROOT)],
            capture_output=True, text=True, timeout=20,
        )  # fmt: skip

    def ours(self, settings):
        return {
            event: [h["command"] for g in settings["hooks"].get(event, []) for h in g["hooks"]
                    if "claude_session_hook.py" in h["command"]]
            for event in EVENTS
        }  # fmt: skip

    def test_adds_the_hook_for_every_event_with_an_absolute_path(self):
        """TEST-TT-027-05 verifies REQ-TT-027-05: a new settings file."""
        done = self.install()
        self.assertEqual(done.returncode, 0, done.stderr)
        settings = json.loads(self.settings.read_text())
        for event, commands in self.ours(settings).items():
            self.assertEqual(len(commands), 1, event)
            self.assertIn(str(ROOT / "scripts" / "claude_session_hook.py"), commands[0])
            self.assertTrue(commands[0].endswith("--user"), commands[0])

    def test_keeps_everything_else_backs_up_and_runs_once(self):
        """TEST-TT-027-05 verifies REQ-TT-027-05: other settings and hooks stay, a backup is
        written, a second run changes nothing."""
        self.settings.parent.mkdir(parents=True)
        before = {
            "model": "opus",
            "permissions": {"allow": ["Bash(ls:*)"]},
            "hooks": {"Stop": [{"hooks": [{"type": "command", "command": "say done"}]}],
                      "PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "x"}]}]},
        }  # fmt: skip
        self.settings.write_text(json.dumps(before, indent=2))
        self.assertEqual(self.install().returncode, 0)
        after = json.loads(self.settings.read_text())
        self.assertEqual(after["model"], "opus")
        self.assertEqual(after["permissions"], before["permissions"])
        self.assertEqual(after["hooks"]["PreToolUse"], before["hooks"]["PreToolUse"])
        stop = [h["command"] for g in after["hooks"]["Stop"] for h in g["hooks"]]
        self.assertIn("say done", stop)
        backups = list(self.settings.parent.glob("settings.json.bak-*"))
        self.assertEqual(len(backups), 1)
        self.assertEqual(json.loads(backups[0].read_text()), before)
        text = self.settings.read_text()
        self.assertEqual(self.install().returncode, 0)
        self.assertEqual(self.settings.read_text(), text)  # nothing added twice
        self.assertEqual(len(list(self.settings.parent.glob("settings.json.bak-*"))), 1)
        self.assertTrue(all(len(c) == 1 for c in self.ours(after).values()))


if __name__ == "__main__":
    unittest.main()
