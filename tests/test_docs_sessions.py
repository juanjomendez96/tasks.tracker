"""TT-027: the docs describe background agents, worktrees and the user-level hook (stdlib only)."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class SessionDocs(unittest.TestCase):
    def test_docs_describe_agents_worktrees_and_the_user_hook(self):
        """TEST-TT-027-08 verifies REQ-TT-027-08."""
        readme = (ROOT / "code-docs/features/claude-sessions.md").read_text(encoding="utf-8")  # moved out of the README (TT-074)
        claude = (ROOT / "CLAUDE.md").read_text(encoding="utf-8")
        model = (ROOT / "code-docs" / "data-model.md").read_text(encoding="utf-8")
        self.assertIn("make install-user-hooks", readme)
        self.assertIn("Background agents", readme)
        self.assertIn("install_user_hooks.py", claude)
        self.assertIn("SubagentStart", claude)
        self.assertIn("`parent_id`", model)


if __name__ == "__main__":
    unittest.main()
