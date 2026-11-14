"""TEST-TT-035-03 verifies REQ-TT-035-03: changed paths decide which CI jobs run."""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import changes  # noqa: E402

BOTH = {"backend": True, "frontend": True, "docs_only": False}


class Classify(unittest.TestCase):
    def test_backend_only(self):
        self.assertEqual(changes.classify(["backend/app/main.py"]), {"backend": True, "frontend": False, "docs_only": False})

    def test_frontend_only(self):
        self.assertEqual(changes.classify(["frontend/src/App.tsx"]), {"backend": False, "frontend": True, "docs_only": False})

    def test_workflows_run_everything(self):
        self.assertEqual(changes.classify([".github/workflows/ci.yml"]), BOTH)

    def test_docs_only(self):
        """TEST-TT-074-07 verifies REQ-TT-074-07: code-docs/ paths, images and the LICENSE are docs-only."""
        paths = ["README.md", "code-docs/specs/TT-035/scope.md", "code-docs/architecture.md", "backend/README.md", "code-docs/assets/x.png", "LICENSE"]
        self.assertEqual(changes.classify(paths), {"backend": False, "frontend": False, "docs_only": True})

    def test_a_markdown_file_in_backend_does_not_run_backend(self):
        self.assertFalse(changes.classify(["backend/NOTES.md"])["backend"])

    def test_tooling_and_e2e_are_neither_but_not_docs(self):
        self.assertEqual(
            changes.classify(["scripts/changes.py", "tests/test_changes.py", "e2e/tests/copy.spec.ts", "Makefile"]),
            {"backend": False, "frontend": False, "docs_only": False},
        )

    def test_unknown_runs_everything(self):
        self.assertEqual(changes.classify(None), BOTH)
        self.assertEqual(changes.classify([]), BOTH)


class Cli(unittest.TestCase):
    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, str(ROOT / "scripts" / "changes.py"), *args],
            cwd=ROOT, capture_output=True, text=True, check=True,
        ).stdout

    def test_no_range_means_everything(self):
        self.assertEqual(self.run_cli(), "backend=true\nfrontend=true\n")

    def test_a_bad_range_means_everything(self):
        self.assertEqual(self.run_cli("0" * 40, "f" * 40), "backend=true\nfrontend=true\n")

    def test_a_real_range(self):
        with tempfile.TemporaryDirectory() as tmp:
            def git(*a):
                return subprocess.run(["git", *a], cwd=tmp, capture_output=True, text=True, check=True).stdout.strip()

            git("init", "-q")
            git("config", "user.email", "t@example.com")
            git("config", "user.name", "t")
            Path(tmp, "README.md").write_text("a\n")
            git("add", "."), git("commit", "-qm", "a")
            base = git("rev-parse", "HEAD")
            Path(tmp, "frontend").mkdir()
            Path(tmp, "frontend", "x.ts").write_text("x\n")
            git("add", "."), git("commit", "-qm", "b")
            head = git("rev-parse", "HEAD")
            out = subprocess.run(
                [sys.executable, str(ROOT / "scripts" / "changes.py"), base, head],
                cwd=tmp, capture_output=True, text=True, check=True,
            ).stdout
        self.assertEqual(out, "backend=false\nfrontend=true\n")


if __name__ == "__main__":
    unittest.main()
