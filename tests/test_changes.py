"""Local pre-push change classification (TT-079)."""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import changes  # noqa: E402


class DocsOnly(unittest.TestCase):
    """TEST-TT-079-02 verifies REQ-TT-079-02."""

    def test_docs_only_paths_include_docs_vault_images_and_license(self):
        """TEST-TT-074-07 verifies REQ-TT-074-07."""
        paths = ["README.md", "code-docs/specs/TT-079/scope.md", "backend/README.md", "code-docs/assets/x.png", "LICENSE"]
        self.assertTrue(changes.docs_only(paths))

    def test_code_or_unknown_changes_are_not_docs_only(self):
        for paths in (["backend/app/main.py"], ["scripts/pre_push.py"], None, []):
            with self.subTest(paths=paths):
                self.assertFalse(changes.docs_only(paths))
