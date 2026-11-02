"""TT-007: the shared access token is gone from the repository (runs on the host, no Docker)."""

import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAMES = ("TRACKER_TOKEN", "VITE_TRACKER_TOKEN")
# History and the spec itself must be able to talk about the old token.
EXEMPT_PREFIXES = ("specs/", "CHANGELOG.md", "docs/adr/")
# Documentation that still describes the old setup: the docs update of TT-007 removes these
# entries, and with them this allowance.
DOCS_STILL_TO_UPDATE = ("README.md", "docs/architecture.md", "docs/samd/config.md")


class NoSharedToken(unittest.TestCase):
    def test_no_tracked_file_uses_the_shared_token(self):
        """TEST-TT-007-47 verifies REQ-TT-007-47: TRACKER_TOKEN and VITE_TRACKER_TOKEN are gone."""
        files = subprocess.run(
            ["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True
        ).stdout.split()
        found = []
        for name in files:
            if name.startswith(EXEMPT_PREFIXES) or name in DOCS_STILL_TO_UPDATE:
                continue
            if name == "tests/test_no_shared_token.py":
                continue
            path = ROOT / name
            if not path.is_file():
                continue
            try:
                text = path.read_text()
            except UnicodeDecodeError:
                continue
            found += [name for token in NAMES if token in text]
        self.assertEqual(found, [])

    def test_the_api_starts_without_it(self):
        """TEST-TT-007-47 verifies REQ-TT-007-47: the settings have no field for it."""
        text = (ROOT / "backend" / "app" / "config.py").read_text()
        self.assertNotIn("tracker_token", text)


if __name__ == "__main__":
    unittest.main()
