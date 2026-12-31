"""GitHub Actions quota regression guard."""

import os
import shutil
import subprocess
import tempfile
import textwrap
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

    def test_pending_pages_runs_are_queued(self):
        """TEST-TT-080-01 verifies REQ-TT-080-01."""
        concurrency = PAGES.read_text().split("\nconcurrency:\n", 1)[1].split("\njobs:", 1)[0]
        self.assertIn("queue: max", concurrency)
        self.assertIn("cancel-in-progress: false", concurrency)

    @unittest.skipUnless(shutil.which("node"), "the release guard requires Node.js")
    def test_release_source_guard(self):
        """TEST-TT-080-01 verifies REQ-TT-080-02."""
        step = PAGES.read_text().split("- name: Verify the release source", 1)[1]
        script = textwrap.dedent(step.split("run: |\n", 1)[1].split("\n      - ", 1)[0])
        env = dict(os.environ, DEFAULT_BRANCH="main", GIT_CONFIG_GLOBAL=os.devnull)

        with tempfile.TemporaryDirectory() as repo:
            manifest = Path(repo) / "frontend" / "package.json"
            manifest.parent.mkdir()
            manifest.write_text('{"version": "1.0.0"}')

            def git(*args):
                subprocess.run(
                    ["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", *args],
                    cwd=repo,
                    env=env,
                    check=True,
                    capture_output=True,
                )

            git("init")
            git("add", "frontend/package.json")
            git("commit", "-m", "release fixture")
            git("update-ref", "refs/remotes/origin/main", "HEAD")

            def guard(tag):
                return subprocess.run(
                    ["bash", "-e", "-c", script],
                    cwd=repo,
                    env=dict(env, GITHUB_REF_NAME=tag),
                    capture_output=True,
                    text=True,
                )

            result = guard("v1.0.0")
            self.assertEqual(result.returncode, 0, result.stderr)
            for tag, message in (
                ("v1.0.0-rc.1", "Expected a stable release tag"),
                ("v0.9.9", "Expected a stable release tag"),
                ("v1.0.1", "does not match"),
            ):
                with self.subTest(tag=tag):
                    result = guard(tag)
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn(message, result.stdout)
            git("commit", "--allow-empty", "-m", "off-main fixture")
            self.assertNotEqual(guard("v1.0.0").returncode, 0)

    def test_publishing_instructions_are_linked(self):
        """TEST-TT-080-04 verifies REQ-TT-080-06."""
        public_url = "https://juanjomendez96.github.io/tasks.tracker/"
        self.assertIn(public_url, (ROOT / "README.md").read_text())
        landing_page = (ROOT / "code-docs/features/landing-page.md").read_text()
        self.assertIn(public_url, landing_page)
        self.assertIn("## Publishing a release", landing_page)
        self.assertIn("Re-run", landing_page)


if __name__ == "__main__":
    unittest.main()
