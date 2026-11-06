/**
 * Colour themes (TT-040): the presets of `theme.css` (`html[data-preset]`). The same ids are listed
 * in `backend/app/services/preferences.py`; `tests/test_theme_contrast.py` checks all three agree and
 * that each swatch is its preset's light accent, surface and ink.
 */
export const THEMES = [
  { id: "studio", label: "Soft studio", swatch: ["#ff6b57", "#eef3f0", "#16302b"] },
  { id: "night", label: "Night shift", swatch: ["#0a8fbf", "#f4f6fc", "#0e1220"] },
  { id: "drafting", label: "Drafting table", swatch: ["#2d5bff", "#f8fafc", "#14213d"] },
  { id: "contrast", label: "High contrast", swatch: ["#0040c1", "#ffffff", "#000000"] },
  { id: "warm", label: "Warm", swatch: ["#1f7a72", "#faf5ea", "#2e2a22"] },
  { id: "forest", label: "Forest", swatch: ["#a85a17", "#f3f6ee", "#1c2a1a"] },
  { id: "ocean", label: "Ocean", swatch: ["#0f6fa8", "#f2f6fa", "#0f2233"] },
  { id: "mono", label: "Mono", swatch: ["#2f6fed", "#f7f7f7", "#161616"] },
] as const;
