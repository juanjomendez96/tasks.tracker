"""TEST-TT-025-13 verifies REQ-TT-025-13: `make doctor` says what is wrong and how to fix it."""

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, os.path.dirname(__file__))
from test_claude_session_hook import TOKEN, FakeTracker  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DOCTOR = ROOT / "scripts" / "doctor.py"


class Doctor(unittest.TestCase):
    def setUp(self):
        self.tracker = FakeTracker()
        self.tracker.status = 200
        self.addCleanup(self.tracker.close)
        self.repo = tempfile.mkdtemp()
        Path(self.repo, ".claude").mkdir()
        shutil.copy(ROOT / ".claude" / "settings.json", Path(self.repo, ".claude", "settings.json"))

    def run_doctor(self, token=TOKEN, url=None, home=None):
        env = {"PATH": os.environ.get("PATH", ""), "TRACKER_API_URL": url or self.tracker.url}
        if token is not None:
            env["TRACKER_API_TOKEN"] = token
        return subprocess.run(
            [sys.executable, str(DOCTOR), "--root", self.repo, "--home", home or tempfile.mkdtemp()],
            capture_output=True,
            text=True,
            env=env,
            timeout=20,
        )

    def test_all_good(self):
        """TEST-TT-027-06 verifies REQ-TT-027-06 (five project events) and TEST-TT-027-05 verifies
        REQ-TT-027-05 (the user-level hook reported; optional, so `info`, not a failure)."""
        done = self.run_doctor()
        self.assertEqual(done.returncode, 0, done.stdout)
        lines = done.stdout.splitlines()
        self.assertEqual([l[:4] for l in lines], ["ok  "] * 4 + ["info"], done.stdout)
        self.assertIn("make install-user-hooks", done.stdout)
        home = tempfile.mkdtemp()
        subprocess.run([sys.executable, str(ROOT / "scripts" / "install_user_hooks.py"), "--home", home,
                        "--root", str(ROOT)], check=True, capture_output=True)  # fmt: skip
        done = self.run_doctor(home=home)
        self.assertEqual([l[:4] for l in done.stdout.splitlines()], ["ok  "] * 5, done.stdout)
        self.assertNotIn(TOKEN, done.stdout + done.stderr)

    def test_missing_token(self):
        done = self.run_doctor(token=None)
        self.assertEqual(done.returncode, 1)
        self.assertIn("TRACKER_API_TOKEN is not set", done.stdout)
        self.assertIn("Security", done.stdout)  # where to make one

    def test_tracker_down(self):
        done = self.run_doctor(url="http://127.0.0.1:9")
        self.assertEqual(done.returncode, 1)
        self.assertIn("not reachable", done.stdout)
        self.assertIn("make up", done.stdout)

    def test_token_rejected(self):
        self.tracker.status = 401
        done = self.run_doctor()
        self.assertEqual(done.returncode, 1)
        self.assertIn("rejected", done.stdout)
        self.assertNotIn(TOKEN, done.stdout + done.stderr)

    def test_hooks_missing(self):
        Path(self.repo, ".claude", "settings.json").write_text(json.dumps({"enabledPlugins": {}}))
        done = self.run_doctor()
        self.assertEqual(done.returncode, 1)
        self.assertIn("hooks", done.stdout)


class Configured(unittest.TestCase):
    def test_settings_run_the_hook_on_start_end_and_stop(self):
        """TEST-TT-027-06 verifies REQ-TT-027-06: background agents too (SubagentStart/Stop)."""
        settings = json.loads((ROOT / ".claude" / "settings.json").read_text())
        self.assertIn("enabledPlugins", settings)  # existing content kept
        for event in ("SessionStart", "SessionEnd", "Stop", "SubagentStart", "SubagentStop"):
            commands = [h["command"] for group in settings["hooks"][event] for h in group["hooks"]]
            self.assertTrue(any("claude_session_hook.py" in c for c in commands), event)
        self.assertEqual(json.loads((ROOT / ".tasks-tracker.json").read_text()), {"project": "tasks-tracker"})


if __name__ == "__main__":
    unittest.main()
