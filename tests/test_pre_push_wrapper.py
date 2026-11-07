"""TEST-TT-043-01 verifies REQ-TT-043-01: the `.githooks/pre-push` wrapper."""

import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WRAPPER = ROOT / ".githooks" / "pre-push"


def run_wrapper(top: Path) -> subprocess.CompletedProcess:
    """Run the wrapper as git would, from a checkout at `top`, with no inherited GIT_* variables."""
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    subprocess.run(["git", "init", "-q", str(top)], check=True, env=env)
    return subprocess.run(
        ["sh", str(WRAPPER), "origin", "git@example.com:repo.git"],
        cwd=top, env=env, input="", capture_output=True, text=True,
    )


class PrePushWrapper(unittest.TestCase):
    def test_a_checkout_without_the_script_has_nothing_to_check(self):
        # The pr-evidence worktree that `make evidence` pushes from has no scripts/ (TT-043).
        with tempfile.TemporaryDirectory() as tmp:
            done = run_wrapper(Path(tmp))
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(done.stderr, "")

    def test_a_checkout_with_the_script_runs_it_with_the_hook_arguments(self):
        with tempfile.TemporaryDirectory() as tmp:
            top = Path(tmp)
            (top / "scripts").mkdir()
            (top / "scripts" / "pre_push.py").write_text(
                "import sys\nprint(' '.join(sys.argv[1:]))\nsys.exit(3)\n"
            )
            done = run_wrapper(top)
        self.assertEqual(done.returncode, 3)
        self.assertEqual(done.stdout.strip(), "origin git@example.com:repo.git")


if __name__ == "__main__":
    unittest.main()
