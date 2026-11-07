"""TEST-TT-058-02 verifies REQ-TT-058-02: idea status badges are readable in every theme.

A badge's text is `ink` on a 16% tint of a theme token over `surface` (`STATUSES` in
frontend/src/features/ideas/status.tsx). This checks that every status names a token, that the tint is
16%, and that ink reaches 4.5:1 (7:1 in High contrast) on each tint in all presets, light and dark.
"""

import re
import unittest
from pathlib import Path

from test_theme_contrast import AA, AAA, blocks, contrast

ROOT = Path(__file__).resolve().parent.parent
STATUS_TSX = ROOT / "frontend" / "src" / "features" / "ideas" / "status.tsx"
TINT = 0.16


def statuses() -> dict[str, str]:
    """status id -> the token its badge is tinted with."""
    text = STATUS_TSX.read_text()
    return dict(re.findall(r'(\w+): \{ label: "[^"]+", token: "--([a-z0-9-]+)"', text))


def resolved(found, preset: str, mode: str) -> dict[str, str]:
    """The tokens in effect: :root, then :root.dark, then the preset's light and dark blocks."""
    tokens = dict(found[("studio", "light")])
    if mode == "dark":
        tokens.update(found[("studio", "dark")])
    if preset != "studio":
        tokens.update(found[(preset, "light")])
        if mode == "dark":
            tokens.update(found[(preset, "dark")])
    return tokens


def mix(colour: str, base: str, amount: float) -> str:
    """`color-mix(in srgb, colour amount, base)`."""
    a, b = colour.lstrip("#"), base.lstrip("#")
    channels = [
        round(int(a[i : i + 2], 16) * amount + int(b[i : i + 2], 16) * (1 - amount))
        for i in (0, 2, 4)
    ]
    return "#" + "".join(f"{c:02x}" for c in channels)


class IdeaStatusContrast(unittest.TestCase):
    def test_every_status_has_a_token_and_the_tint_is_16_percent(self):
        self.assertEqual(
            set(statuses()), {"new", "exploring", "promoted", "done", "discarded"}
        )
        self.assertIn(f"TINT = {int(TINT * 100)}", STATUS_TSX.read_text())

    def test_ink_is_readable_on_every_badge_in_every_theme(self):
        found = blocks()
        for preset, mode in found:
            tokens = resolved(found, preset, mode)
            floor = AAA if preset == "contrast" else AA
            for status, token in statuses().items():
                with self.subTest(preset=preset, mode=mode, status=status):
                    tint = mix(tokens[token], tokens["surface"], TINT)
                    ratio = contrast(tokens["ink"], tint)
                    self.assertGreaterEqual(ratio, floor, f"{ratio:.2f}")


if __name__ == "__main__":
    unittest.main()
