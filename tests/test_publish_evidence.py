import importlib.util
import shutil
import unittest
from pathlib import Path

from tests.test_makefile_check import dry_run

spec = importlib.util.spec_from_file_location(
    "publish_evidence", Path(__file__).resolve().parent.parent / "scripts" / "publish_evidence.py"
)
pe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pe)


class CaptionTests(unittest.TestCase):
    def test_turns_a_filename_into_a_sentence(self):
        self.assertEqual(pe.caption("task-dialog-read-only.png"), "Task dialog read only")
        self.assertEqual(pe.caption("new_project_modal.png"), "New project modal")


class CommentTests(unittest.TestCase):
    def build(self, files, tests=""):
        return pe.build_comment("me/app", "abc123", "pr-4/9f8e7d6", files, "9f8e7d6aaaa", tests)

    def test_starts_with_the_marker_so_a_rerun_finds_it(self):
        self.assertTrue(self.build(["a.png"]).startswith(pe.MARKER))

    def test_links_every_image_at_the_evidence_commit(self):
        body = self.build(["b-shot.png", "a-shot.png"])
        self.assertIn("(https://github.com/me/app/blob/abc123/pr-4/9f8e7d6/a-shot.png?raw=true)", body)
        self.assertLess(body.index("a-shot.png"), body.index("b-shot.png"))  # sorted

    def test_names_the_commit_and_test_summary(self):
        body = self.build(["a.png"], tests="6 passed")
        self.assertIn("Playwright run against `9f8e7d6`: 6 passed", body)
        self.assertIn("Playwright run against `9f8e7d6`.", self.build(["a.png"]))


class FreshTests(unittest.TestCase):
    """TEST-TT-043-02 verifies REQ-TT-043-02: only screenshots taken since the commit are posted."""

    def test_keeps_the_pngs_written_after_the_commit(self):
        import os
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for name, when in (("old.png", 100), ("new.png", 300), ("notes.txt", 300)):
                (folder / name).write_text("x")
                os.utime(folder / name, (when, when))
            self.assertEqual(pe.fresh(folder, since=200), ["new.png"])
            self.assertEqual(pe.fresh(folder, since=400), [])


@unittest.skipUnless(shutil.which("make"), "make is not installed")
class MakeEvidenceTests(unittest.TestCase):
    """TEST-TT-043-02 verifies REQ-TT-043-02: `make evidence` publishes, it does not rerun e2e."""

    def test_make_evidence_only_publishes(self):
        out = dry_run("evidence")
        self.assertIn("publish_evidence.py", out)
        self.assertNotIn("playwright test", out)


if __name__ == "__main__":
    unittest.main()
