import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from next_version import apply_bump, bump_for, highest  # noqa: E402


class BumpFor(unittest.TestCase):
    def test_fix_is_patch(self):
        """TEST-TT-079-03 verifies REQ-TT-079-03: release versioning remains local."""
        self.assertEqual(bump_for("fix: handle empty board"), "patch")

    def test_feat_is_minor(self):
        self.assertEqual(bump_for("feat: add export endpoint"), "minor")

    def test_feat_bang_is_major(self):
        self.assertEqual(bump_for("feat!: rename API fields"), "major")

    def test_scope_and_bang(self):
        self.assertEqual(bump_for("fix(api)!: drop legacy route"), "major")
        self.assertEqual(bump_for("feat(ui): new section"), "minor")

    def test_breaking_change_footer_is_major(self):
        self.assertEqual(bump_for("fix: change response", "BREAKING CHANGE: new format"), "major")

    def test_other_types_do_not_release(self):
        for s in ("docs: update readme", "chore: bump", "test: add case", "refactor: tidy", "ci: tweak"):
            self.assertIsNone(bump_for(s), s)

    def test_non_conventional_subject_ignored(self):
        self.assertIsNone(bump_for("Update README"))
        self.assertIsNone(bump_for("feature: not a real type"))
        self.assertIsNone(bump_for("fix:missing space"))


class Highest(unittest.TestCase):
    def test_picks_highest(self):
        self.assertEqual(highest(["patch", None, "minor"]), "minor")
        self.assertEqual(highest(["patch", "major", "minor"]), "major")

    def test_none_when_nothing_releases(self):
        self.assertIsNone(highest([None, None]))
        self.assertIsNone(highest([]))


class ApplyBump(unittest.TestCase):
    def test_bumps_reset_lower_parts(self):
        self.assertEqual(apply_bump("1.2.3", "patch"), "1.2.4")
        self.assertEqual(apply_bump("1.2.3", "minor"), "1.3.0")
        self.assertEqual(apply_bump("1.2.3", "major"), "2.0.0")

    def test_first_feat_from_zero(self):
        self.assertEqual(apply_bump("0.0.0", "minor"), "0.1.0")

    def test_no_bump_keeps_version(self):
        self.assertEqual(apply_bump("1.2.3", None), "1.2.3")


if __name__ == "__main__":
    unittest.main()
