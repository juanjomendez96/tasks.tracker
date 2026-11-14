"""The test suites run on several workers (TT-039)."""

import re
import shutil
import unittest
from pathlib import Path

from tests.test_makefile_check import dry_run

ROOT = Path(__file__).resolve().parent.parent


class BackendInParallel(unittest.TestCase):
    """TEST-TT-039-02 verifies REQ-TT-039-02."""

    def test_pytest_runs_on_at_most_four_workers_by_default(self):
        pyproject = (ROOT / "backend/pyproject.toml").read_text()
        self.assertRegex(pyproject, r'"pytest-xdist[>=~]')
        addopts = re.search(r'^addopts = "(.*)"$', pyproject, re.M)
        self.assertIsNotNone(addopts)
        self.assertIn("-n auto", addopts.group(1))
        self.assertIn("--maxprocesses=4", addopts.group(1))

    @unittest.skipUnless(shutil.which("make"), "make is not installed")
    def test_make_test_passes_pytest_addopts_through(self):
        self.assertRegex(dry_run("test"), r"exec -e PYTEST_ADDOPTS api pytest")

    def test_ci_gets_no_new_job_or_matrix(self):
        ci = (ROOT / ".github/workflows/ci.yml").read_text()
        self.assertNotIn("matrix", ci)
        jobs = re.findall(r"^  (\w+):$", ci.split("\njobs:\n", 1)[1], re.M)
        self.assertEqual(jobs, ["checks", "backend", "frontend"])
        self.assertIn("uv run pytest -q", ci)


class BrowserInParallel(unittest.TestCase):
    """TEST-TT-039-03 verifies REQ-TT-039-03."""

    def test_spec_files_run_on_four_workers_unless_e2e_workers_says_otherwise(self):
        config = (ROOT / "e2e/playwright.config.ts").read_text()
        self.assertNotRegex(config, r"(?m)^  workers: 1\b")
        self.assertIn("process.env.E2E_WORKERS", config)
        self.assertRegex(config, r"\?\? 4\b")
        self.assertRegex(config, r"fullyParallel: false")

    def test_speed_budgets_and_bulk_seeding_run_alone_after_the_others(self):
        config = (ROOT / "e2e/playwright.config.ts").read_text()
        self.assertIn('name: "chromium", grepInvert: /@alone/', config)
        self.assertIn('name: "alone", grep: /@alone/, dependencies: ["chromium"], workers: 1', config)
        tagged = sorted(
            p.name
            for p in (ROOT / "e2e/tests").glob("*.spec.ts")
            if '{ tag: "@alone" }' in p.read_text()
        )
        self.assertEqual(tagged, ["analytics.spec.ts", "canvas.spec.ts", "roadmap.spec.ts"])

    def test_each_worker_has_its_own_run_account(self):
        self.assertIn("process.env.TEST_PARALLEL_INDEX", (ROOT / "e2e/auth.ts").read_text())
        for name in ("global-setup.ts", "global-teardown.ts"):
            with self.subTest(file=name):
                self.assertIn("slot < config.workers", (ROOT / "e2e" / name).read_text())
        config = (ROOT / "e2e/playwright.config.ts").read_text()
        self.assertIn("storageState: runFiles().state", config)


class DocsName(unittest.TestCase):
    """TEST-TT-039-05 verifies REQ-TT-039-05."""

    def test_docs_say_how_to_change_the_worker_counts(self):
        for name in ("CLAUDE.md", "code-docs/features/running-the-stack.md"):  # the manual moved out of the README (TT-074)
            text = (ROOT / name).read_text()
            with self.subTest(doc=name):
                self.assertIn("E2E_WORKERS", text)
                self.assertIn("PYTEST_ADDOPTS", text)


if __name__ == "__main__":
    unittest.main()
