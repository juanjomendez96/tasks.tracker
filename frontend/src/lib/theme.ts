import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "./api";
import type { Preferences, ThemeMode } from "./types";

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

export const MODES: { id: ThemeMode; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
];

const DEFAULT: Preferences = { theme: "studio", mode: "system" };

/** Anything unknown (an old cache, a removed preset) falls back to the default. */
function known(p: { theme?: string | null; mode?: string | null }): Preferences {
  return {
    theme: THEMES.some((t) => t.id === p.theme) ? p.theme! : DEFAULT.theme,
    mode: MODES.find((m) => m.id === p.mode)?.id ?? DEFAULT.mode,
  };
}

// Storage can be blocked (private windows, policies): the theme then just isn't cached.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/**
 * The theme this browser showed last: painted before the account answers and on the sign-in page.
 * `theme` held "light"/"dark" before TT-040, so it still counts as the mode until `mode` is set.
 */
export function cachedTheme(): Preferences {
  return known({ theme: read("preset"), mode: read("mode") ?? read("theme") });
}

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

export function applyTheme({ theme, mode }: Preferences) {
  const root = document.documentElement;
  root.dataset.preset = theme;
  root.classList.toggle("dark", mode === "dark" || (mode === "system" && darkQuery().matches));
}

/**
 * The signed-in person's theme and mode. The account's value (GET /api/me/preferences) wins once it
 * has loaded; until then the cached one shows. A change applies at once, is cached and saved.
 */
export function useTheme() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["preferences"], queryFn: api.preferences, staleTime: Infinity });
  const [cached] = useState(cachedTheme);
  const { theme, mode } = data ? known(data) : cached;

  useEffect(() => {
    const current = { theme, mode };
    applyTheme(current);
    write("preset", theme);
    write("mode", mode);
    if (mode !== "system") return;
    const media = darkQuery(); // System follows the OS setting live
    const follow = () => applyTheme(current);
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [theme, mode]);

  const set = (change: Partial<Preferences>) => {
    qc.setQueryData<Preferences>(["preferences"], { theme, mode, ...change });
    api
      .setPreferences(change)
      .then((saved) => qc.setQueryData(["preferences"], saved))
      .catch(() => {
        /* kept in this browser; the account keeps its last saved value */
      });
  };
  return { theme, mode, set };
}
