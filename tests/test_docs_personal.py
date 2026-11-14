"""TT-041: the docs describe the assignee, the personal project and My work (stdlib only)."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(doc: str) -> str:
    return (ROOT / doc).read_text(encoding="utf-8")


class PersonalDocs(unittest.TestCase):
    def test_docs_describe_assignee_personal_project_and_my_work(self):
        """TEST-TT-041-16 verifies REQ-TT-041-16: each doc names what it must, and the rule's ADR."""
        expected = {
            "CLAUDE.md": ["assignee_id", "personal_owner_id", "list_my_tasks", "ADR-0012"],
            "code-docs/features/assignee-and-personal-projects.md": ["Personal", "My work", "Assignee"],  # moved out of the README (TT-074)
            "code-docs/data-model.md": ["personal_owner_id", "assignee_id", "assignee_access", "0012"],
            "code-docs/architecture.md": ["personal project", "ADR-0012"],
            "code-docs/mcp-tools.md": ['project: "personal"', "`list_my_tasks`", "`assignee`"],
        }
        for doc, words in expected.items():
            body = read(doc)
            for word in words:
                self.assertIn(word, body, f"{doc} does not mention {word!r}")
        self.assertTrue(
            (ROOT / "code-docs/adr/0012-personal-projects-are-visible-only-to-their-owner.md").exists()
        )


if __name__ == "__main__":
    unittest.main()
