"""GitHub Actions quota regression guard."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKFLOWS = ROOT / ".github" / "workflows"


class NoCiWorkflow(unittest.TestCase):
    def test_repository_has_no_workflow_yaml(self):
        """TEST-TT-079-01 verifies REQ-TT-079-01."""
        workflows = [
            path.relative_to(ROOT).as_posix()
            for path in WORKFLOWS.glob("*")
            if path.is_file() and path.suffix.lower() in {".yml", ".yaml"}
        ]
        self.assertEqual(workflows, [])


if __name__ == "__main__":
    unittest.main()
