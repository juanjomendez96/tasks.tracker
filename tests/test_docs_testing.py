"""TEST-TT-035-10 verifies REQ-TT-035-10: the docs describe local e2e, not e2e in CI."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ("CLAUDE.md", "AGENTS.md", "README.md", "code-docs/samd/sdlc.md", "code-docs/features/running-the-stack.md")


class DocsTesting(unittest.TestCase):
    def test_no_doc_says_ci_runs_the_browser_tests(self):
        claims = [
            r"`e2e` job in `ci\.yml`",
            r"`e2e` CI job",
            r"end-to-end browser tests with Playwright;",
            r"the Playwright tests, and the PR title",
            r"the `e2e` job also posts",
            r"every PR and push to `main`",
        ]
        for name in DOCS:
            text = (ROOT / name).read_text()
            for claim in claims:
                with self.subTest(doc=name, claim=claim):
                    self.assertIsNone(re.search(claim, text))

    def test_the_local_workflow_is_documented(self):
        for name in ("README.md", "AGENTS.md", "CLAUDE.md"):
            text = (ROOT / name).read_text()
            with self.subTest(doc=name):
                self.assertIn("make install-git-hooks", text)
                self.assertIn("make check", text)
        readme = (ROOT / "code-docs/features/running-the-stack.md").read_text()  # moved out of the README (TT-074)
        self.assertIn("--no-verify", readme)
        self.assertIn("SKIP_E2E=1", readme)
        self.assertIn("run_in_background", (ROOT / "AGENTS.md").read_text())
        self.assertIn("make evidence", (ROOT / "code-docs/samd/sdlc.md").read_text())


if __name__ == "__main__":
    unittest.main()
