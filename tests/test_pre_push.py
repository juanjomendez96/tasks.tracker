"""The pre-push hook's decisions and how it runs its steps (TT-035), without Docker or a network."""

import io
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import pre_push  # noqa: E402

ZERO = "0" * 40
HEAD = "a" * 40
OLD = "b" * 40
FULL = ["stack", "lint", "typecheck", "unit", "e2e"]


def update(remote_ref="refs/heads/fix/tt-1", local_sha=HEAD, remote_sha=OLD, local_ref=None):
    return pre_push.Update(local_ref or remote_ref, local_sha, remote_ref, remote_sha)


def plan(updates, changed=("frontend/src/App.tsx",), env=None, head=HEAD):
    return pre_push.plan(updates, head, lambda u: None if changed is None else list(changed), env or {})


class Plan(unittest.TestCase):
    """TEST-TT-035-06 verifies REQ-TT-035-06."""

    def test_reads_what_git_sends(self):
        text = f"refs/heads/x {HEAD} refs/heads/x {OLD}\n\n"
        self.assertEqual(pre_push.parse(text), [pre_push.Update("refs/heads/x", HEAD, "refs/heads/x", OLD)])

    def test_a_code_push_runs_everything(self):
        self.assertEqual(plan([update()]), FULL)

    def test_nothing_for_deletions_tags_main_and_evidence(self):
        for u in (
            update(local_sha=ZERO),
            update(remote_ref="refs/tags/v1.0.0"),
            update(remote_ref="refs/heads/main"),
            update(remote_ref="refs/heads/pr-evidence", local_sha="c" * 40),
            update(remote_sha=HEAD),  # nothing new to send
        ):
            with self.subTest(update=u):
                self.assertEqual(plan([u]), [])
        self.assertEqual(plan([]), [])

    def test_refuses_a_branch_that_is_not_checked_out_here(self):
        with self.assertRaises(pre_push.Refuse) as caught:
            plan([update(local_sha="c" * 40)])
        self.assertIn("fix/tt-1", str(caught.exception))
        self.assertIn("--no-verify", str(caught.exception))

    def test_docs_only_runs_only_the_unit_tests(self):
        """TEST-TT-074-07 verifies REQ-TT-074-07: code-docs/ paths, images and the LICENSE are docs-only."""
        self.assertEqual(plan([update()], changed=["README.md", "code-docs/specs/TT-1/scope.md", "code-docs/a.md", "code-docs/assets/a.png", "LICENSE"]), ["unit"])

    def test_skip_e2e(self):
        self.assertEqual(plan([update()], env={"SKIP_E2E": "1"}), FULL[:-1])

    def test_unknown_changes_run_everything(self):
        self.assertEqual(plan([update()], changed=None), FULL)

    def test_a_new_branch_diffs_from_the_merge_base(self):
        calls = []

        def git(*args):
            calls.append(args)
            return {("merge-base", "origin/main", HEAD): "m" * 40}.get(args, "README.md\n")

        u = update(remote_sha=ZERO)
        self.assertEqual(pre_push.changed_paths(u, git), ["README.md"])
        self.assertIn(("diff", "--name-only", "m" * 40, HEAD), calls)

    def test_an_unknown_base_is_not_docs_only(self):
        def git(*args):
            raise pre_push.GitError(args)

        self.assertIsNone(pre_push.changed_paths(update(remote_sha=ZERO), git))
        self.assertIsNone(pre_push.changed_paths(update(), git))


class FakeRunner:
    def __init__(self, fail=(), running="api\nweb\n"):
        self.calls, self.fail, self.running = [], set(fail), running

    def __call__(self, cmd, capture=False):
        self.calls.append(cmd)
        if cmd[:4] == ["docker", "compose", "ps", "--status"]:
            return 0, self.running
        name = " ".join(cmd)
        return (1 if any(f in name for f in self.fail) else 0), ""


def run(steps, runner, healthy=True, ports=None):
    out, seen = io.StringIO(), []

    def health(url):
        seen.append(url)
        return healthy

    code = pre_push.run(steps, runner, ports or {"WEB_PORT": "6173", "API_PORT": "9000", "DB_PORT": "6432"}, health, out)
    return code, out.getvalue(), seen


class Run(unittest.TestCase):
    def test_every_step_in_order(self):
        """TEST-TT-035-07 verifies REQ-TT-035-07: all green, the push goes on."""
        runner = FakeRunner()
        code, out, _ = run(FULL, runner)
        self.assertEqual(code, 0)
        joined = [" ".join(c) for c in runner.calls]
        self.assertTrue(any("ruff check" in c for c in joined))
        self.assertTrue(any("ruff format --check" in c for c in joined))
        self.assertIn("make typecheck", joined)  # TEST-TT-049-02 verifies REQ-TT-049-02: e2e too
        self.assertTrue(any("unittest discover -s tests" in c for c in joined))
        self.assertEqual(joined[-1], "make e2e")

    def test_stops_at_the_first_failure(self):
        """TEST-TT-035-07 verifies REQ-TT-035-07."""
        runner = FakeRunner(fail=["ruff check"])
        code, out, _ = run(FULL, runner)
        self.assertEqual(code, 1)
        self.assertIn("lint", out)
        self.assertFalse(any("make e2e" == " ".join(c) for c in runner.calls))
        self.assertFalse(any("typecheck" in " ".join(c) for c in runner.calls))

    def test_an_e2e_failure_says_where_the_output_is(self):
        """TEST-TT-035-07 verifies REQ-TT-035-07."""
        code, out, _ = run(FULL, FakeRunner(fail=["make e2e"]))
        self.assertEqual(code, 1)
        self.assertIn("e2e/test-results", out)

    def test_starts_this_checkouts_stack_when_it_is_not_running(self):
        """TEST-TT-035-08 verifies REQ-TT-035-08."""
        runner = FakeRunner(running="db\n")
        code, _, seen = run(["stack"], runner)
        self.assertEqual(code, 0)
        self.assertIn(["make", "up"], runner.calls)
        self.assertEqual(seen, ["http://localhost:9000/health"])

    def test_uses_a_running_stack_as_it_is(self):
        """TEST-TT-035-08 verifies REQ-TT-035-08."""
        runner = FakeRunner()
        code, _, seen = run(["stack"], runner)
        self.assertEqual(code, 0)
        self.assertNotIn(["make", "up"], runner.calls)
        self.assertEqual(seen, ["http://localhost:9000/health"])

    def test_a_stack_that_does_not_come_up_names_the_ports(self):
        """TEST-TT-035-08 verifies REQ-TT-035-08."""
        code, out, _ = run(["stack", "lint"], FakeRunner(running=""), healthy=False)
        self.assertEqual(code, 1)
        for name in ("WEB_PORT", "API_PORT", "DB_PORT"):
            self.assertIn(name, out)

    def test_ports_come_from_the_environment_then_env_file(self):
        """TEST-TT-035-08 verifies REQ-TT-035-08: the same rule as the Makefile (TT-034)."""
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp, ".env").write_text("TRACKER_SECRET_KEY=x\nAPI_PORT=9000\nWEB_PORT=6173\n")
            ports = pre_push.ports(Path(tmp), {"WEB_PORT": "7173"})
        self.assertEqual(ports, {"WEB_PORT": "7173", "API_PORT": "9000", "DB_PORT": "5432"})


GIT_LOCAL = (
    "GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_PREFIX", "GIT_COMMON_DIR",
    "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES",
)


class StepEnvironment(unittest.TestCase):
    """Git exports GIT_DIR and friends to hooks; the steps must not inherit them (TT-042)."""

    def test_steps_get_the_environment_without_gits_local_variables(self):
        """TEST-TT-042-01 verifies REQ-TT-042-01."""
        kept = {"PATH": "/usr/bin", "SKIP_E2E": "1", "WEB_PORT": "6173", "API_PORT": "9000",
                "DB_PORT": "6432", "GIT_SSH_COMMAND": "ssh"}
        env = pre_push.step_env({**kept, **{name: "/elsewhere" for name in GIT_LOCAL}})
        self.assertEqual(env, kept)

    def test_a_steps_git_finds_its_own_repository_while_git_dir_is_set(self):
        """TEST-TT-042-02 verifies REQ-TT-042-02: what broke the session-hook tests in the hook."""
        with tempfile.TemporaryDirectory() as tmp:
            other, mine = Path(tmp, "other"), Path(tmp, "mine")
            for repo in (other, mine):
                subprocess.run(["git", "init", "-q", str(repo)], check=True)
            with mock.patch.dict(os.environ, {"GIT_DIR": str(other / ".git")}):
                cmd = ["git", "-C", str(mine), "rev-parse", "--absolute-git-dir"]
                code, out = pre_push.runner(cmd, capture=True)
            self.assertEqual(code, 0)
            self.assertEqual(Path(out.strip()).resolve(), (mine / ".git").resolve())


if __name__ == "__main__":
    unittest.main()
