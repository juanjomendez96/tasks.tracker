import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { PRESETS } from "../../../site/src/themes";
import { contrast, parseTokens, tokenCss } from "../../../site/src/tokens";

// REQ-TT-077-07 (tokens from theme.css) and the contrast half of REQ-TT-077-11. Tests without a page.
const CSS = readFileSync(path.resolve(import.meta.dirname, "../../../frontend/src/theme.css"), "utf8");
const tokens = parseTokens(CSS);

test("TEST-TT-077-07 verifies REQ-TT-077-07: the switcher offers the app's eight presets", () => {
  expect(PRESETS.map((p) => p.id).sort()).toEqual(Object.keys(tokens).sort());
  expect(PRESETS).toHaveLength(8);
});

test("TEST-TT-077-07 verifies REQ-TT-077-07: the site's CSS is theme.css's own token blocks", () => {
  const css = tokenCss(CSS);
  for (const id of Object.keys(tokens)) expect(css).toContain(`[data-swatch="${id}"]`);
  expect(css).toContain(':root[data-preset="night"].dark');
  expect(css).toContain("--accent: #ff6b57");
});

test("TEST-TT-077-07 verifies REQ-TT-077-07: every font a preset uses is one the site hosts", () => {
  const used = new Set([...CSS.matchAll(/--font-(?:display|body):\s*"([^"]+)"/g)].map((m) => m[1]));
  expect([...used].sort()).toEqual(["Bricolage Grotesque", "DM Sans", "Geist", "Instrument Sans"]);
  const css = readFileSync(path.resolve(import.meta.dirname, "../../../site/src/fonts.css"), "utf8");
  for (const family of used) expect(css).toContain(`font-family: "${family}"`);
});

for (const [id, modes] of Object.entries(tokens)) {
  for (const mode of ["light", "dark"] as const) {
    test(`TEST-TT-077-11 verifies REQ-TT-077-11: ${id} ${mode} text pairs reach 4.5:1`, () => {
      const t = modes[mode];
      for (const bg of [t.bg, t.surface, t["surface-2"]]) {
        expect(contrast(t.ink, bg), `ink on ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t["ink-soft"], bg), `ink-soft on ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.claude, bg), `claude on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(t.ink, t["claude-soft"]), "ink on claude-soft").toBeGreaterThanOrEqual(4.5);
    });
  }
}
