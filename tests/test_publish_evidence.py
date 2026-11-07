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


def folder_of(tmp, files):
    """PNGs (and other files) with the given modification times."""
    import os

    folder = Path(tmp)
    for name, when in files:
        (folder / name).write_text("x")
        os.utime(folder / name, (when, when))
    return folder


class ScreenshotsTests(unittest.TestCase):
    def test_keeps_the_pngs_written_after_the_commit(self):
        """TEST-TT-043-02 verifies REQ-TT-043-02: only screenshots taken since the commit are posted."""
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            folder = folder_of(tmp, (("old.png", 100), ("new.png", 300), ("notes.txt", 300)))
            self.assertEqual(pe.screenshots(folder, since=200), ["new.png"])
            self.assertEqual(pe.screenshots(folder, since=400), [])

    def test_keeps_only_the_names_of_the_changed_specs(self):
        """TEST-TT-051-01 verifies REQ-TT-051-01: fresh AND named by a changed spec."""
        import tempfile

        files = (("mine.png", 300), ("board-7-dark.png", 300), ("theirs.png", 300), ("mine-old.png", 300),
                 ("stale.png", 100), ("mine.txt", 300))
        with tempfile.TemporaryDirectory() as tmp:
            folder = folder_of(tmp, files)
            got = pe.screenshots(folder, since=200, names=["mine", "board-*-*", "stale"])
            self.assertEqual(got, ["board-7-dark.png", "mine.png"])
            self.assertEqual(pe.screenshots(folder, since=200, names=[]), [])

    def test_an_explicit_folder_is_posted_as_it_is(self):
        """TEST-TT-051-02 verifies REQ-TT-051-02: no filter for a folder passed with --dir."""
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            folder = folder_of(tmp, (("old.png", 100), ("picked.png", 300), ("notes.txt", 300)))
            self.assertEqual(pe.screenshots(folder), ["old.png", "picked.png"])


class EvidenceNamesTests(unittest.TestCase):
    """TEST-TT-051-01 verifies REQ-TT-051-01: the names a spec file passes to evidence()."""

    def test_finds_every_quote_style_and_page_variable(self):
        text = """
          await evidence(page, "task-dialog");
          await evidence(second.page, 'board-forest-dark');
          await evidence(
            them,
            "enrol-qr",
          );
          await evidence(page, `plain-template`);
          // not a call: evidenceOf(page, "nope"), page.evidence
        """
        self.assertEqual(
            pe.evidence_names(text),
            ["task-dialog", "board-forest-dark", "enrol-qr", "plain-template"],
        )

    def test_a_template_part_matches_anything(self):
        self.assertEqual(pe.evidence_names("evidence(second.page, `board-${id}-${mode}`)"), ["board-*-*"])


class ChangedSpecsTests(unittest.TestCase):
    """TEST-TT-051-01 verifies REQ-TT-051-01: only e2e spec files count."""

    def test_keeps_the_e2e_spec_files(self):
        paths = ["e2e/tests/board.spec.ts", "e2e/helpers.ts", "frontend/src/a.spec.ts",
                 "e2e/tests/sub/x.spec.ts", "README.md"]
        self.assertEqual(pe.changed_specs(paths), ["e2e/tests/board.spec.ts", "e2e/tests/sub/x.spec.ts"])


@unittest.skipUnless(shutil.which("make"), "make is not installed")
class MakeEvidenceTests(unittest.TestCase):
    """TEST-TT-043-02 verifies REQ-TT-043-02: `make evidence` publishes, it does not rerun e2e."""

    def test_make_evidence_only_publishes(self):
        out = dry_run("evidence")
        self.assertIn("publish_evidence.py", out)
        self.assertNotIn("playwright test", out)


if __name__ == "__main__":
    unittest.main()
