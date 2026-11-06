"""The CI workflow's shape (TT-035), read as text: the standard library has no YAML parser."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CI = (ROOT / ".github" / "workflows" / "ci.yml").read_text()


def section(name: str) -> str:
    """The top-level YAML block `name:` up to the next top-level key."""
    m = re.search(rf"^{name}:.*?(?=^\S|\Z)", CI, flags=re.M | re.S)
    assert m, name
    return m.group(0)


def jobs() -> dict[str, str]:
    """Each job's block under `jobs:`, by id."""
    body = section("jobs")
    parts = re.split(r"^  ([a-z][\w-]*):\s*$", body, flags=re.M)
    return dict(zip(parts[1::2], parts[2::2]))


class CiWorkflow(unittest.TestCase):
    def test_no_browser_tests_and_only_pull_requests(self):
        """TEST-TT-035-01 verifies REQ-TT-035-01."""
        self.assertNotIn("playwright", CI.lower())
        self.assertNotIn("publish_evidence", CI)
        on = section("on")
        self.assertIn("pull_request", on)
        self.assertIn("workflow_dispatch", on)
        self.assertNotIn("push", on)
        self.assertEqual(re.sub(r"\s+", " ", section("permissions")).strip(), "permissions: contents: read")
        self.assertNotRegex(CI, r"(contents|pull-requests): write")

    def test_older_runs_are_cancelled(self):
        """TEST-TT-035-02 verifies REQ-TT-035-02."""
        block = section("concurrency")
        self.assertIn("group: ci-${{ github.ref }}", block)
        self.assertIn("cancel-in-progress: true", block)

    def test_one_quick_job_and_skips_through_if(self):
        """TEST-TT-035-04 verifies REQ-TT-035-04."""
        found = jobs()
        self.assertEqual(set(found), {"checks", "backend", "frontend"})
        checks = found["checks"]
        self.assertIn("scripts/changes.py", checks)
        self.assertIn("python -m unittest discover -s tests", checks)
        self.assertIn("grep -Eq '^[a-z]+(\\([^)]+\\))?!?: .+'", checks)  # the PR-title rule, unchanged
        self.assertLess(checks.index("scripts/changes.py"), checks.index("unittest"))  # outputs first
        for job in ("backend", "frontend"):
            with self.subTest(job=job):
                self.assertIn("needs: checks", found[job])
                self.assertIn(f"needs.checks.outputs.{job} == 'true'", found[job])
        self.assertNotRegex(section("on"), r"paths")

    def test_uv_downloads_are_cached(self):
        """TEST-TT-035-05 verifies REQ-TT-035-05."""
        backend = jobs()["backend"]
        self.assertRegex(backend, r"astral-sh/setup-uv@\S+\s+with:\s+enable-cache: true")


if __name__ == "__main__":
    unittest.main()
