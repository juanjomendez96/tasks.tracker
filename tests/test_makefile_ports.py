"""TEST-TT-034-04 verifies REQ-TT-034-04: make targets use the stack's own ports."""

import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def dry_run(target, env_file=None, **environ):
    """`make -n <target>` with the repository's Makefile, from a folder holding only `env_file`."""
    env = {"PATH": os.environ["PATH"], "HOME": os.environ.get("HOME", ""), **environ}
    with tempfile.TemporaryDirectory() as tmp:
        if env_file is not None:
            (Path(tmp) / ".env").write_text(env_file)
        return subprocess.run(
            ["make", "-n", "-f", str(ROOT / "Makefile"), target],
            cwd=tmp, env=env, capture_output=True, text=True, check=True,
        ).stdout


@unittest.skipUnless(shutil.which("make"), "make is not installed")
class MakefilePorts(unittest.TestCase):
    def test_e2e_defaults(self):
        out = dry_run("e2e")
        self.assertIn("E2E_BASE_URL=http://localhost:5173", out)
        self.assertIn("E2E_API_URL=http://localhost:8000", out)

    def test_e2e_reads_the_ports_from_env_file(self):
        out = dry_run("e2e", "TRACKER_SECRET_KEY=x\nWEB_PORT=6173\nAPI_PORT=9000\n")
        self.assertIn("E2E_BASE_URL=http://localhost:6173", out)
        self.assertIn("E2E_API_URL=http://localhost:9000", out)

    def test_the_environment_wins_over_env_file(self):
        out = dry_run("e2e", "WEB_PORT=6173\n", WEB_PORT="7173")
        self.assertIn("E2E_BASE_URL=http://localhost:7173", out)

    def test_lan_url_prints_the_ports(self):
        out = dry_run("lan-url", "WEB_PORT=6173\nWEB_PROD_PORT=9080\n")
        self.assertIn(":6173", out)
        self.assertIn(":9080", out)
        self.assertNotIn(":5173", out)


if __name__ == "__main__":
    unittest.main()
