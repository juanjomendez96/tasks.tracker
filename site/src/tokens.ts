// The site's colour tokens ARE the app's: this reads frontend/src/theme.css (REQ-TT-077-07). The Vite plugin
// emits its `:root` blocks as they are, and the tests use `parseTokens` for the contrast checks.

export type Tokens = Record<string, string>;
export type PresetTokens = Record<string, { light: Tokens; dark: Tokens }>;

const BLOCK = /(:root[^{}]*)\{([^{}]*)\}/g;

function declarations(body: string): Tokens {
  const out: Tokens = {};
  for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

/** Light and dark tokens per preset id ("studio" is the plain `:root`), each on top of the base palette. */
export function parseTokens(css: string): PresetTokens {
  const light: Record<string, Tokens> = {};
  const dark: Record<string, Tokens> = {};
  for (const m of css.matchAll(BLOCK)) {
    const selector = m[1].trim();
    const id = /data-preset="([\w-]+)"/.exec(selector)?.[1] ?? "studio";
    const into = selector.endsWith(".dark") ? dark : light;
    into[id] = { ...into[id], ...declarations(m[2]) };
  }
  const out: PresetTokens = {};
  for (const id of Object.keys(light)) {
    const base = { ...light.studio, ...light[id] };
    out[id] = { light: base, dark: { ...base, ...dark.studio, ...dark[id] } };
  }
  return out;
}

/**
 * The CSS the site uses: theme.css's own `:root` blocks, plus a copy of each preset's light block under
 * `[data-swatch="id"]`, so the switcher can paint a preset's colours without switching to it.
 */
export function tokenCss(css: string): string {
  const out: string[] = [];
  for (const m of css.matchAll(BLOCK)) {
    const selector = m[1].trim();
    out.push(`${selector} {${m[2]}}`);
    if (!selector.endsWith(".dark")) {
      const id = /data-preset="([\w-]+)"/.exec(selector)?.[1] ?? "studio";
      out.push(`[data-swatch="${id}"] {${m[2]}}`);
    }
  }
  return out.join("\n");
}

function channel(v: number) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function luminance(hex: string) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((x) => x + x).join("") : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
/** WCAG contrast ratio of two #rrggbb colours. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
