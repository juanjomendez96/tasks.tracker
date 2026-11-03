"""TT-025: the Claude Code session hook, run as Claude Code runs it, against a fake tracker."""

import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HOOK = Path(__file__).resolve().parent.parent / "scripts" / "claude_session_hook.py"
SID = "00893aaf-19fa-41d2-8238-13269b9b3ca0"
TOKEN = "tt_secret-token-value-123"


class FakeTracker:
    """Records requests; `status`, `delay` and `projects` shape the answers."""

    def __init__(self):
        self.requests, self.status, self.delay = [], 201, 0.0
        self.projects = [{"id": 7, "slug": "tasks-tracker"}]
        self.refuse_project = False
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def _answer(self, body):
                if outer.delay:
                    time.sleep(outer.delay)
                code = outer.status
                if outer.refuse_project and isinstance(body, dict) and body.get("project_id"):
                    code = 404
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                payload = outer.projects if self.path.startswith("/api/projects") else {"ok": True}
                self.wfile.write(json.dumps(payload).encode())

            def do_GET(self):
                outer.requests.append(("GET", self.path, None, dict(self.headers)))
                self._answer(None)

            def do_POST(self):
                length = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(length) or b"null")
                outer.requests.append(("POST", self.path, body, dict(self.headers)))
                self._answer(body)

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def posts(self):
        return [(path, body) for method, path, body, _ in self.requests if method == "POST"]

    def close(self):
        self.server.shutdown()


class HookTest(unittest.TestCase):
    def setUp(self):
        self.tracker = FakeTracker()
        self.home = tempfile.mkdtemp()
        self.repo = tempfile.mkdtemp()  # not a git repository unless a test makes it one
        self.addCleanup(self.tracker.close)

    def run_hook(self, event, *, token=TOKEN, url=None, stdin=None, args=(), project_dir=None, **fields):
        data = {
            "session_id": SID,
            "transcript_path": f"{self.home}/.claude/projects/x/{SID}.jsonl",  # never exists
            "cwd": self.repo,
            "hook_event_name": event,
            **fields,
        }
        env = {
            "PATH": os.environ.get("PATH", ""),
            "HOME": self.home,
            "CLAUDE_PROJECT_DIR": project_dir or self.repo,
            "TRACKER_API_URL": url or self.tracker.url,
        }
        if token is not None:
            env["TRACKER_API_TOKEN"] = token
        started = time.monotonic()
        done = subprocess.run(
            [sys.executable, str(HOOK), *args],
            input=stdin if stdin is not None else json.dumps(data),
            capture_output=True,
            text=True,
            env=env,
            timeout=10,
        )
        return done, time.monotonic() - started

    def log(self):
        path = Path(self.home) / ".claude" / "tasks-tracker-hook.log"
        return path.read_text() if path.exists() else ""

    def test_start_registers_the_real_session(self):
        """TEST-TT-025-01 verifies REQ-TT-025-01."""
        done, _ = self.run_hook("SessionStart", source="startup", model="claude-opus-5-5")
        self.assertEqual(done.returncode, 0)
        (path, body), = [p for p in self.tracker.posts() if p[0] == "/api/sessions"]
        self.assertEqual(body["external_session_id"], SID)
        self.assertEqual(body["start_source"], "startup")
        self.assertEqual(body["model"], "claude-opus-5-5")
        self.assertEqual(body["cwd"], self.repo)
        self.assertTrue(body["transcript_path"].endswith(f"{SID}.jsonl"))
        self.assertIsNone(body["git_branch"])  # not a git repository: null, never guessed
        self.assertIsNone(body["git_commit"])
        headers = self.tracker.requests[-1][3]
        self.assertEqual(headers.get("Authorization"), f"Bearer {TOKEN}")

    def test_start_reads_branch_and_commit_from_git(self):
        """TEST-TT-025-01 verifies REQ-TT-025-01 (git values)."""
        git = ["git", "-C", self.repo, "-c", "user.email=t@example.com", "-c", "user.name=T"]
        subprocess.run([*git, "init", "-q", "-b", "work"], check=True)
        subprocess.run([*git, "commit", "-q", "--allow-empty", "-m", "x"], check=True)
        self.run_hook("SessionStart", source="resume")
        body = self.tracker.posts()[-1][1]
        self.assertEqual(body["git_branch"], "work")
        self.assertRegex(body["git_commit"], r"^[0-9a-f]{7,40}$")
        self.assertEqual(body["start_source"], "resume")

    def test_start_tells_the_model_its_session_id(self):
        """TEST-TT-025-08 verifies REQ-TT-025-08."""
        done, _ = self.run_hook("SessionStart", source="startup")
        out = json.loads(done.stdout)
        self.assertEqual(out["hookSpecificOutput"]["hookEventName"], "SessionStart")
        self.assertIn(SID, out["hookSpecificOutput"]["additionalContext"])

    def test_end_and_stop(self):
        """TEST-TT-025-01 verifies REQ-TT-025-01 (end and activity events)."""
        self.tracker.status = 200
        self.run_hook("SessionEnd", reason="prompt_input_exit")
        self.run_hook("Stop")
        self.assertEqual(
            self.tracker.posts(),
            [(f"/api/sessions/{SID}/end", {"reason": "prompt_input_exit"}), (f"/api/sessions/{SID}/activity", None)],
        )

    def test_never_gets_in_the_way(self):
        """TEST-TT-025-09 verifies REQ-TT-025-09: down, slow, 401, 500, bad stdin."""
        cases = {
            "down": dict(url="http://127.0.0.1:9"),
            "bad stdin": dict(stdin="{not json"),
        }
        for name, kw in cases.items():
            done, took = self.run_hook("SessionStart", source="startup", **kw)
            self.assertEqual((done.returncode, done.stdout, done.stderr), (0, "", ""), name)
            self.assertLess(took, 2.5, name)
        for status in (401, 500):
            self.tracker.status = status
            done, took = self.run_hook("SessionStart", source="startup")
            self.assertEqual((done.returncode, done.stdout, done.stderr), (0, "", ""), status)
            self.assertLess(took, 2.5)
        self.tracker.status, self.tracker.delay = 201, 5
        done, took = self.run_hook("SessionStart", source="startup")
        self.assertEqual(done.returncode, 0)
        self.assertLess(took, 2.5)

    def test_log_says_why_and_never_holds_the_token(self):
        """TEST-TT-025-10 verifies REQ-TT-025-10."""
        self.tracker.status = 401
        done, _ = self.run_hook("SessionStart", source="startup")
        done2, _ = self.run_hook("SessionEnd", reason="other", url="http://127.0.0.1:9")
        missing, _ = self.run_hook("Stop", token=None)
        log = self.log()
        self.assertIn("401", log)
        self.assertIn(SID, log)
        self.assertIn("TRACKER_API_TOKEN is not set", log)
        for text in (log, done.stdout, done.stderr, done2.stdout, done2.stderr, missing.stdout, missing.stderr):
            self.assertNotIn(TOKEN, text)
            self.assertNotIn("Bearer", text)

    def test_project_comes_from_the_repository_file(self):
        """TEST-TT-025-11 verifies REQ-TT-025-11."""
        self.run_hook("SessionStart", source="startup")
        self.assertNotIn("project_id", self.tracker.posts()[-1][1])  # no file: no project
        Path(self.repo, ".tasks-tracker.json").write_text(json.dumps({"project": "tasks-tracker"}))
        self.run_hook("SessionStart", source="startup")
        self.assertEqual(self.tracker.posts()[-1][1]["project_id"], 7)
        # An invisible project: the session is still recorded, without a project.
        self.tracker.refuse_project = True
        self.tracker.requests.clear()
        done, _ = self.run_hook("SessionStart", source="startup")
        bodies = [b for p, b in self.tracker.posts() if p == "/api/sessions"]
        self.assertEqual([b.get("project_id") for b in bodies], [7, None])
        self.assertIn(SID, json.loads(done.stdout)["hookSpecificOutput"]["additionalContext"])
        # An unknown slug: no project at all.
        Path(self.repo, ".tasks-tracker.json").write_text(json.dumps({"project": "nope"}))
        self.tracker.requests.clear()
        self.run_hook("SessionStart", source="startup")
        self.assertNotIn("project_id", self.tracker.posts()[-1][1])

    def test_the_transcript_is_never_opened(self):
        """TEST-TT-025-12 verifies REQ-TT-025-12: an unreadable transcript changes nothing."""
        transcript = Path(self.home, "t.jsonl")
        transcript.write_text("secret conversation")
        transcript.chmod(0)
        self.addCleanup(transcript.chmod, 0o600)
        done, _ = self.run_hook("SessionStart", source="startup", transcript_path=str(transcript))
        self.assertEqual(done.returncode, 0)
        body = self.tracker.posts()[-1][1]
        self.assertEqual(body["transcript_path"], str(transcript))
        self.assertNotIn("secret conversation", json.dumps(self.tracker.requests))


    # --- TT-027: background agents, worktrees and the user-level hook --------------------------

    def git(self, cwd, *args):
        base = ["git", "-C", cwd, "-c", "user.email=t@example.com", "-c", "user.name=T"]
        subprocess.run([*base, *args], check=True, capture_output=True)

    def worktree(self):
        """A main repository (self.repo, with the marker) and a worktree of an older branch
        that has neither the marker nor the project hook."""
        self.git(self.repo, "init", "-q", "-b", "main")
        self.git(self.repo, "commit", "-q", "--allow-empty", "-m", "old")
        self.git(self.repo, "branch", "old-branch")
        Path(self.repo, ".tasks-tracker.json").write_text(json.dumps({"project": "tasks-tracker"}))
        tree = Path(tempfile.mkdtemp()) / "wt"
        self.git(self.repo, "worktree", "add", "-q", str(tree), "old-branch")
        return str(tree)

    def test_a_background_agent_is_recorded_under_its_session(self):
        """TEST-TT-027-01 verifies REQ-TT-027-01 and TEST-TT-027-02 verifies REQ-TT-027-02."""
        tree = self.worktree()
        done, _ = self.run_hook(
            "SubagentStart", agent_id="agent-77", agent_type="general-purpose"
        )
        self.assertEqual((done.returncode, done.stdout), (0, ""))
        (path, body), = [p for p in self.tracker.posts() if p[0] == "/api/sessions"]
        self.assertEqual(body["external_session_id"], "agent-77")
        self.assertEqual(body["parent_session_id"], SID)
        self.assertEqual(body["agent_type"], "general-purpose")
        self.assertEqual(body["start_source"], "subagent")
        self.assertEqual(body["git_branch"], "main")
        self.tracker.status = 200
        self.run_hook(
            "SubagentStop",
            cwd=tree,
            agent_id="agent-77",
            agent_type="general-purpose",
            agent_transcript_path=f"{self.home}/subagents/agent-77.jsonl",
            last_assistant_message="SECRET final answer",
            stop_hook_active=False,
        )
        path, body = self.tracker.posts()[-1]
        self.assertEqual(path, "/api/sessions/agent-77/end")
        self.assertEqual(body["reason"], "subagent_stop")
        self.assertEqual(body["cwd"], tree)
        self.assertEqual(body["git_branch"], "old-branch")
        self.assertRegex(body["git_commit"], r"^[0-9a-f]{7,40}$")
        self.assertTrue(body["transcript_path"].endswith("agent-77.jsonl"))
        self.assertNotIn("SECRET", json.dumps(self.tracker.requests))

    def test_a_worktree_finds_the_main_repository_marker(self):
        """TEST-TT-027-03 verifies REQ-TT-027-03."""
        tree = self.worktree()
        self.run_hook("SessionStart", source="startup", cwd=tree, project_dir=tree)
        body = self.tracker.posts()[-1][1]
        self.assertEqual(body["project_id"], 7)
        self.assertEqual(body["git_branch"], "old-branch")

    def test_the_user_level_hook_records_only_where_no_project_hook_runs(self):
        """TEST-TT-027-04 verifies REQ-TT-027-04."""
        user = ("--user",)
        # Another repository (no marker here or in a main repository): nothing at all.
        done, _ = self.run_hook("SessionStart", source="startup", args=user)
        self.assertEqual((done.returncode, done.stdout, self.tracker.requests), (0, "", []))
        self.assertEqual(self.log(), "")
        tree = self.worktree()
        # This repository with its own project hook: the project hook records, not this copy.
        settings = Path(self.repo, ".claude", "settings.json")
        settings.parent.mkdir()
        settings.write_text(json.dumps({"hooks": {"Stop": [{"hooks": [{"type": "command",
            "command": 'python3 "$CLAUDE_PROJECT_DIR"/scripts/claude_session_hook.py'}]}]}}))
        self.run_hook("SessionStart", source="startup", args=user)
        self.assertEqual(self.tracker.requests, [])
        # A worktree of an old branch (no project hook there): the user-level copy records it.
        done, _ = self.run_hook("SessionStart", source="startup", cwd=tree, project_dir=tree, args=user)
        body = self.tracker.posts()[-1][1]
        self.assertEqual((body["project_id"], body["git_branch"]), (7, "old-branch"))
        self.assertIn(SID, json.loads(done.stdout)["hookSpecificOutput"]["additionalContext"])


if __name__ == "__main__":
    unittest.main()
