// The presets the switcher offers: the ids and names of frontend/src/lib/theme.ts. The colours come from
// theme.css itself (see tokens.ts); a test checks that the ids are the same.
export const PRESETS = [
  { id: "studio", label: "Soft studio" },
  { id: "night", label: "Night shift" },
  { id: "drafting", label: "Drafting table" },
  { id: "contrast", label: "High contrast" },
  { id: "warm", label: "Warm" },
  { id: "forest", label: "Forest" },
  { id: "ocean", label: "Ocean" },
  { id: "mono", label: "Mono" },
] as const;

export const MODES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
] as const;

export type PresetId = (typeof PRESETS)[number]["id"];
export type ModeId = (typeof MODES)[number]["id"];
export const DEFAULT_THEME = { preset: "studio" as PresetId, mode: "system" as ModeId };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private window or blocked storage: the choice just lasts until reload */
  }
}

/** The saved choice; anything unknown falls back to the default. */
export function savedTheme(): { preset: PresetId; mode: ModeId } {
  const preset = PRESETS.find((p) => p.id === read("tt-site.preset"))?.id ?? DEFAULT_THEME.preset;
  const mode = MODES.find((m) => m.id === read("tt-site.mode"))?.id ?? DEFAULT_THEME.mode;
  return { preset, mode };
}

/** Sets `data-preset` and the `dark` class on <html>, as the app does. */
export function applyTheme(preset: PresetId, mode: ModeId) {
  const root = document.documentElement;
  root.dataset.preset = preset;
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
}
