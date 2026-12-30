import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from changelog import HEADER, classify, insert, render  # noqa: E402

REPO = "o/r"


def commit(subject, body="", sha="a" * 40, author="Dev", day="2026-11-01"):
    return {"sha": sha, "author": author, "date": day, "subject": subject, "body": body}


class Classify(unittest.TestCase):
    def test_sections(self):
        """TEST-TT-079-03 verifies REQ-TT-079-03: changelog preparation remains local."""
        self.assertEqual(classify("feat: add x", "")[0], "feat")
        self.assertEqual(classify("fix(api): y", "")[:2], ("fix", "api"))
        self.assertEqual(classify("feat!: z", "")[0], "breaking")
        self.assertEqual(classify("fix: z", "BREAKING CHANGE: no")[0], "breaking")
        self.assertEqual(classify("docs: readme", "")[0], "other")
        self.assertEqual(classify("Initial commit", "")[0], "other")


class Render(unittest.TestCase):
    def test_entry_has_version_date_sha_and_pr(self):
        """TEST-TT-080-05 verifies REQ-TT-080-04."""
        commits = [
            commit("feat(ui): drag cards (#12)", sha="1234567" + "0" * 33),
            commit("fix: empty board", sha="abcdef0" + "0" * 33),
            commit("docs: readme", sha="fedcba9" + "0" * 33),
        ]
        out = render("1.0.0", "v0.1.0", "2026-11-01", REPO, commits)
        self.assertIn("## [1.0.0](https://github.com/o/r/compare/v0.1.0...v1.0.0) - 2026-11-01", out)
        self.assertIn("3 commits: 1 feature, 1 fix, 1 other change.", out)
        self.assertIn("### Features", out)
        self.assertIn("### Bug fixes", out)
        self.assertIn("### Other changes", out)
        self.assertNotIn("### Breaking changes", out)
        self.assertIn("**ui:** drag cards ([`1234567`](https://github.com/o/r/commit/", out)
        self.assertIn("([#12](https://github.com/o/r/pull/12))", out)
        self.assertNotIn("(#12)", out.replace("([#12]", ""))

    def test_breaking_section_and_summary(self):
        out = render("1.0.0", "v0.9.0", "2026-11-01", REPO, [commit("feat!: new format")])
        self.assertIn("### Breaking changes", out)
        self.assertIn("1 commit: 1 breaking change.", out)

    def test_first_release_links_to_tag(self):
        out = render("0.1.0", "", "2026-11-01", REPO, [commit("feat: first")])
        self.assertIn("https://github.com/o/r/releases/tag/v0.1.0", out)


class Insert(unittest.TestCase):
    def test_newest_first_and_idempotent(self):
        first = insert("", render("0.1.0", "", "2026-11-01", REPO, [commit("feat: a")]), "0.1.0")
        self.assertTrue(first.startswith(HEADER))
        second = insert(first, render("0.2.0", "v0.1.0", "2026-11-02", REPO, [commit("fix: b")]), "0.2.0")
        self.assertLess(second.index("## [0.2.0]"), second.index("## [0.1.0]"))
        again = insert(second, render("0.2.0", "v0.1.0", "2026-11-02", REPO, [commit("fix: b")]), "0.2.0")
        self.assertEqual(second, again)


if __name__ == "__main__":
    unittest.main()
