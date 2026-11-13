import contextlib
import importlib.util
import io
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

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


class FakeGit:
    """Stands in for subprocess.run: records commands, answers by a scripted table."""

    def __init__(self, ls_remote=2, fail=(), branches=(), live=()):
        self.calls, self.ls_remote, self.fail = [], ls_remote, fail
        self.branches, self.live = list(branches), list(live)

    def __call__(self, cmd, **kw):
        cmd = list(cmd)
        self.calls.append(cmd)
        text = " ".join(cmd)
        code, out = 0, ""
        if "ls-remote" in cmd:
            code = self.ls_remote
        elif any(f in text for f in self.fail):
            code = 1
        elif cmd[:3] == ["git", "worktree", "list"]:
            out = "".join(f"worktree /x\nbranch refs/heads/{b}\n\n" for b in self.live)
        elif cmd[:2] == ["git", "rev-parse"] and cmd[-1].startswith("refs/heads/"):
            name = cmd[-1][len("refs/heads/"):]
            code, out = (0, "abc") if name in self.branches else (1, "")
        elif cmd[:3] == ["git", "branch", "-D"]:
            self.branches = [b for b in self.branches if b != cmd[3]]
        return subprocess.CompletedProcess(cmd, code, out, "boom")

    def ran(self, *words):
        return [c for c in self.calls if all(w in c for w in words)]


class NetworkFailureTests(unittest.TestCase):
    def prepare(self, git):
        with mock.patch.object(pe.subprocess, "run", git):
            return pe.prepare_worktree(Path("/repo"))

    def test_tt_076_01_other_exit_codes_stop_and_create_nothing(self):
        """TEST-TT-076-01 verifies REQ-TT-076-01."""
        git = FakeGit(ls_remote=128)
        with self.assertRaises(SystemExit) as stop:
            self.prepare(git)
        self.assertIn("exited 128", str(stop.exception))
        self.assertFalse(git.ran("worktree", "add"))
        self.assertFalse(git.ran("--orphan"))

    def test_tt_076_01_exit_2_takes_the_orphan_path_and_0_the_fetch_path(self):
        """TEST-TT-076-01 verifies REQ-TT-076-01."""
        orphan = FakeGit(ls_remote=2)
        path = self.prepare(orphan)
        self.addCleanup(shutil.rmtree, path, True)
        self.assertTrue(orphan.ran("--orphan"))
        fetch = FakeGit(ls_remote=0)
        path = self.prepare(fetch)
        self.addCleanup(shutil.rmtree, path, True)
        self.assertTrue(fetch.ran("fetch"))
        self.assertFalse(fetch.ran("--orphan"))

    def test_tt_076_02_worktree_is_removed_when_the_fetch_fails(self):
        """TEST-TT-076-02 verifies REQ-TT-076-02."""
        git = FakeGit(ls_remote=0, fail=("fetch",))
        before = set(Path(tempfile.gettempdir()).glob("pr-evidence-*"))
        with self.assertRaises(SystemExit):
            self.prepare(git)
        self.assertEqual(set(Path(tempfile.gettempdir()).glob("pr-evidence-*")), before)
        self.assertTrue(git.ran("worktree", "remove", "--force"))

    def test_tt_076_03_orphan_is_a_throwaway_branch_deleted_afterwards(self):
        """TEST-TT-076-03 verifies REQ-TT-076-03."""
        git = FakeGit(ls_remote=2)
        path = self.prepare(git)
        self.addCleanup(shutil.rmtree, path, True)
        self.assertEqual(git.ran("--orphan")[0][-1], pe.FIRST_RUN_BRANCH)
        self.assertNotEqual(pe.FIRST_RUN_BRANCH, pe.BRANCH)
        with mock.patch.object(pe.subprocess, "run", git):
            pe.cleanup(Path("/repo"), path)
        self.assertTrue(git.ran("branch", "-D", pe.FIRST_RUN_BRANCH))


class SweepTests(unittest.TestCase):
    def sweep(self, git):
        err = io.StringIO()
        with mock.patch.object(pe.subprocess, "run", git), contextlib.redirect_stderr(err):
            pe.sweep(Path("/repo"))
        return err.getvalue()

    def test_tt_076_04_prunes_and_deletes_leftover_local_branches(self):
        """TEST-TT-076-04 verifies REQ-TT-076-04."""
        git = FakeGit(branches=[pe.FIRST_RUN_BRANCH, pe.BRANCH])
        err = self.sweep(git)
        self.assertTrue(git.ran("worktree", "prune"))
        self.assertEqual(git.branches, [])
        self.assertEqual(len(err.strip().splitlines()), 2)

    def test_tt_076_04_keeps_a_branch_a_worktree_has_checked_out(self):
        """TEST-TT-076-04 verifies REQ-TT-076-04."""
        git = FakeGit(branches=[pe.BRANCH, pe.FIRST_RUN_BRANCH], live=[pe.FIRST_RUN_BRANCH])
        self.sweep(git)
        self.assertEqual(git.branches, [pe.FIRST_RUN_BRANCH])

    def test_tt_076_04_never_touches_the_remote_and_is_quiet_when_clean(self):
        """TEST-TT-076-04 verifies REQ-TT-076-04."""
        git = FakeGit()
        self.assertEqual(self.sweep(git), "")
        self.assertFalse(git.ran("push"))
        self.assertFalse(git.ran("--delete"))


if __name__ == "__main__":
    unittest.main()
