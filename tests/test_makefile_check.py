"""TEST-TT-035-09 verifies REQ-TT-035-09: install-git-hooks, check and e2e-changed."""

import os
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def dry_run(target):
    env = {"PATH": os.environ["PATH"], "HOME": os.environ.get("HOME", "")}
    with tempfile.TemporaryDirectory() as tmp:
        return subprocess.run(
            ["make", "-n", "-f", str(ROOT / "Makefile"), target],
            cwd=tmp, env=env, capture_output=True, text=True, check=True,
        ).stdout


@unittest.skipUnless(shutil.which("make"), "make is not installed")
class MakefileCheck(unittest.TestCase):
    def test_install_git_hooks(self):
        self.assertIn("git config core.hooksPath .githooks", dry_run("install-git-hooks"))

    def test_check_runs_everything_in_order(self):
        out = dry_run("check")
        steps = [
            "pytest",
            "ruff check app tests alembic",
            "ruff format --check app tests alembic",
            "alembic check",
            "npm run typecheck",
            "cd e2e && npm run typecheck",
            "npm run build",
            "unittest discover -s tests",
            "playwright test",
        ]
        positions = [out.find(s) for s in steps]
        self.assertNotIn(-1, positions, dict(zip(steps, positions)))
        self.assertEqual(positions, sorted(positions))

    def test_typecheck_covers_the_e2e_package(self):
        """TEST-TT-049-01 verifies REQ-TT-049-01: the frontend, then e2e."""
        out = dry_run("typecheck")
        self.assertLess(out.index("exec -T web npm run typecheck"), out.index("cd e2e && npm run typecheck"))

    def test_e2e_changed(self):
        out = dry_run("e2e-changed")
        self.assertIn("--only-changed=origin/main", out)
        self.assertIn("E2E_BASE_URL=http://localhost:5173", out)

    def test_up_reminds_about_the_hook(self):
        self.assertTrue(re.search(r"core\.hooksPath.*install-git-hooks", dry_run("up"), flags=re.S))


if __name__ == "__main__":
    unittest.main()
