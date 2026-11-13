"""TEST-TT-072-15 verifies REQ-TT-072-15: the draft style is readable in every theme.

A field with an unsaved draft (TT-072) has a dashed `ink-soft` border and a `--note-yellow` tint over
`surface` (`.draft-field` in frontend/src/theme.css), and a "Draft" badge on plain `--note-yellow`
(`.draft-badge`). This checks that those rules exist and that `ink` text reaches 4.5:1 (7:1 in High
contrast) on both (the status line is `ink` too: `ink-soft` misses 4.5:1 on some dark tints), and that
the dashed border reaches 3:1 against the surface, in every preset, light and dark.
"""

import re
import unittest
from pathlib import Path

from test_idea_status_contrast import mix, resolved
from test_theme_contrast import AA, AAA, blocks, contrast

ROOT = Path(__file__).resolve().parent.parent
CSS = (ROOT / "frontend" / "src" / "theme.css").read_text()
BORDER = 3.0


def rule(selector: str) -> str:
    found = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", CSS)
    assert found, f"{selector} is missing from theme.css"
    return found.group(1)


class DraftContrast(unittest.TestCase):
    def test_the_draft_rules_use_theme_tokens_only(self):
        field, badge = rule(".draft-field"), rule(".draft-badge")
        self.assertRegex(field, r"color-mix\(in srgb, var\(--note-yellow\) \d+%, var\(--surface\)\)")
        self.assertIn("dashed var(--ink-soft)", field)
        self.assertIn("background: var(--note-yellow)", badge)
        self.assertIn("color: var(--ink)", badge)
        self.assertNotRegex(field + badge, r"#[0-9a-fA-F]{3,6}\b")

    def test_links_in_a_draft_use_ink_not_the_accent(self):
        self.assertIn("color: var(--ink)", rule(".draft-field a"))

    def test_the_draft_parts_use_no_colour_that_misses_contrast_on_the_tint(self):
        # Priority colours are a project's own choice and `ink-soft` misses 4.5:1 on some dark tints, so
        # nothing in the draft parts is drawn with them but that heading. (The browser measure is e2e/tests/drafts-contrast.spec.ts.)
        parts = (ROOT / "frontend" / "src" / "features" / "board" / "DraftParts.tsx").read_text()
        self.assertNotIn("text-prio-", parts)
        # The one `ink-soft` is the "Saved version" heading, on `surface` (checked below).
        self.assertEqual(parts.count("text-ink-soft"), 1)

    def test_text_and_border_are_readable_in_every_theme(self):
        percent = int(re.search(r"var\(--note-yellow\) (\d+)%", rule(".draft-field")).group(1))
        found = blocks()
        for preset, mode in found:
            tokens = resolved(found, preset, mode)
            floor = AAA if preset == "contrast" else AA
            tint = mix(tokens["note-yellow"], tokens["surface"], percent / 100)
            with self.subTest(preset=preset, mode=mode):
                self.assertGreaterEqual(contrast(tokens["ink"], tint), floor, "ink on the field")
                self.assertGreaterEqual(contrast(tokens["ink"], tokens["note-yellow"]), floor, "badge")
                self.assertGreaterEqual(contrast(tokens["ink-soft"], tokens["surface"]), BORDER, "border")
                # The "Saved version" heading sits on `surface` inside the tint.
                self.assertGreaterEqual(contrast(tokens["ink-soft"], tokens["surface"]), floor, "saved version")


if __name__ == "__main__":
    unittest.main()
