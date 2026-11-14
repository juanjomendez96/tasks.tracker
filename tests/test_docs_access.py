"""TT-026: the docs describe the access rules as they are (stdlib only, runs on the host)."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GUIDE = "code-docs/features/users-and-roles.md"  # the manual moved out of the README (TT-074)
DOCS = [GUIDE, "CLAUDE.md", "code-docs/data-model.md", "code-docs/mcp-tools.md"]


class AccessDocs(unittest.TestCase):
    def test_docs_state_the_new_access_rules(self):
        """TEST-TT-026-08 verifies REQ-TT-026-08: no doc keeps the one-admin rule or a required
        first admin, and each place that described them now says how it works."""
        text = {d: (ROOT / d).read_text(encoding="utf-8") for d in DOCS}
        for doc, body in text.items():
            for old in (
                "only admin cannot be removed",
                "removal is refused while the person is a project's only admin",
                "names the project's first admin.",
                "names its first project admin.",
                "default: you",
                "people × projects the admin administers",
            ):
                self.assertNotIn(old, body, f"{doc} still says {old!r}")
        self.assertIn("No admin", text[GUIDE])
        self.assertIn("get_project_for_access", text["CLAUDE.md"])
        self.assertIn("get_project_for_access", text["code-docs/data-model.md"])
        self.assertIn("`first_admin` (str, username, optional)", text["code-docs/mcp-tools.md"])


if __name__ == "__main__":
    unittest.main()
