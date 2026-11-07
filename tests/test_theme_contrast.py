"""TEST-TT-040-04 verifies REQ-TT-040-04: every theme preset is complete and its text readable.

Reads frontend/src/theme.css. A preset's light block (`:root[data-preset="x"]`) also applies in dark
mode and comes after `:root.dark`, so each preset must set every colour token in both of its blocks,
or the other mode's values leak in.
"""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = ROOT / "frontend" / "src" / "theme.css"
THEME_TS = ROOT / "frontend" / "src" / "lib" / "theme.ts"
PREFERENCES = ROOT / "backend" / "app" / "services" / "preferences.py"

COLOUR_TOKENS = {
    "bg", "surface", "surface-2", "ink", "ink-soft", "line", "accent", "accent-ink", "claude",
    "claude-soft", "note-yellow", "note-blue", "note-green", "note-pink", "note-grey",
}  # fmt: skip
BACKGROUNDS = ("bg", "surface", "surface-2")
NEW_PRESETS = {"contrast", "warm", "forest", "ocean", "mono"}
AA, AAA = 4.5, 7.0

BLOCK = re.compile(r":root((?:\[data-preset=\"[a-z]+\"\])?)(\.dark)?\s*\{([^{}]*)\}")
DECL = re.compile(r"--([a-z0-9-]+)\s*:\s*([^;]+);")


def blocks() -> dict[tuple[str, str], dict[str, str]]:
    """(preset, mode) -> the custom properties its own block sets ("studio" is plain :root)."""
    found: dict[tuple[str, str], dict[str, str]] = {}
    for attr, dark, body in BLOCK.findall(CSS.read_text()):
        preset = re.search(r'"([a-z]+)"', attr).group(1) if attr else "studio"
        key = (preset, "dark" if dark else "light")
        found.setdefault(key, {}).update(DECL.findall(body))
    return found


def themes_ts() -> str:
    """The `THEMES` list of lib/theme.ts (not `MODES`, whose entries also have an `id`)."""
    text = THEME_TS.read_text()
    return text[text.index("export const THEMES = [") : text.index("] as const;")]


def luminance(hex_colour: str) -> float:
    h = hex_colour.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    channels = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast(a: str, b: str) -> float:
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


class ThemeContrast(unittest.TestCase):
    def test_the_contrast_formula_matches_wcag(self):
        self.assertAlmostEqual(contrast("#000000", "#ffffff"), 21.0, places=2)
        self.assertAlmostEqual(contrast("#777777", "#ffffff"), 4.48, places=2)

    def test_every_preset_sets_every_colour_token_in_light_and_dark(self):
        found = blocks()
        presets = {p for p, _ in found}
        self.assertGreaterEqual(presets, {"studio", "night", "drafting"} | NEW_PRESETS)
        for preset in presets:
            for mode in ("light", "dark"):
                with self.subTest(preset=preset, mode=mode):
                    missing = COLOUR_TOKENS - found.get((preset, mode), {}).keys()
                    self.assertFalse(missing, f"{preset} {mode} does not set {sorted(missing)}")

    def test_ink_is_readable_on_every_background(self):
        for (preset, mode), tokens in blocks().items():
            floor = AAA if preset == "contrast" else AA
            for background in BACKGROUNDS:
                with self.subTest(preset=preset, mode=mode, background=background):
                    ratio = contrast(tokens["ink"], tokens[background])
                    self.assertGreaterEqual(ratio, floor, f"{preset} {mode}: {ratio:.2f}")

    def test_the_frontend_and_backend_know_the_same_presets(self):
        css = {p for p, _ in blocks()}
        frontend = re.findall(r'id: "([a-z]+)"', themes_ts())
        backend = re.search(r"THEMES = \(([^)]*)\)", PREFERENCES.read_text()).group(1)
        self.assertEqual(set(frontend), css)
        self.assertEqual(set(re.findall(r'"([a-z]+)"', backend)), css)
        self.assertEqual(len(frontend), len(css), "a preset is listed twice in lib/theme.ts")

    def test_each_swatch_shows_its_light_accent_surface_and_ink(self):
        found = blocks()
        swatches = re.findall(
            r'id: "([a-z]+)".*?swatch: \["(#[0-9a-f]+)", "(#[0-9a-f]+)", "(#[0-9a-f]+)"\]',
            themes_ts(),
            re.S,
        )
        self.assertEqual(len(swatches), len(found) // 2)
        for preset, accent, surface, ink in swatches:
            light = found[(preset, "light")]
            with self.subTest(preset=preset):
                self.assertEqual(
                    (accent, surface, ink), (light["accent"], light["surface"], light["ink"])
                )


if __name__ == "__main__":
    unittest.main()
