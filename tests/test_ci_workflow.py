"""GitHub Actions quota regression guard."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKFLOWS = ROOT / ".github" / "workflows"
PAGES = WORKFLOWS / "pages.yml"


class PagesOnlyWorkflow(unittest.TestCase):
    def test_repository_has_only_the_pages_workflow(self):
        """TEST-TT-079-01 verifies REQ-TT-079-01."""
        workflows = [
            path.relative_to(ROOT).as_posix()
            for path in WORKFLOWS.glob("*")
            if path.is_file() and path.suffix.lower() in {".yml", ".yaml"}
        ]
        self.assertEqual(workflows, [".github/workflows/pages.yml"])

    def test_pages_build_and_deploy_require_a_stable_published_release(self):
        """TEST-TT-080-01 verifies REQ-TT-080-01, REQ-TT-080-02 and REQ-TT-080-03."""
        self.assertTrue(PAGES.is_file(), "the Pages workflow is missing")
        source = PAGES.read_text()
        trigger = source.split("\npermissions:", 1)[0].split("\non:\n", 1)[1]
        self.assertEqual(trigger.strip(), "release:\n    types: [published]")
        build, deploy = source.split("\n  deploy:\n")
        for contract in (
            "github.event.release.prerelease == false",
            "ref: ${{ github.sha }}",
            "persist-credentials: false",
            "contents: read",
            "${GITHUB_REF_NAME#v}",
            "frontend/package.json",
            "git merge-base --is-ancestor HEAD",
            "run: make site",
            "path: site/dist/",
        ):
            self.assertIn(contract, build)
        self.assertNotIn("pages: write", build)
        self.assertNotIn("id-token: write", build)
        for contract in ("needs: build", "pages: write", "id-token: write", "name: github-pages"):
            self.assertIn(contract, deploy)
        self.assertNotIn("contents: write", source)


if __name__ == "__main__":
    unittest.main()
