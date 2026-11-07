// Where this person last left a project's canvas (pan and zoom, TT-057): a view preference kept in this
// browser only, like the collapsed columns. Storage can be missing, blocked or hold an old value, so every
// access is guarded and a bad value means "the start position".

export type View = { x: number; y: number; z: number };

const keyOf = (projectId: number) => `tt.canvas.${projectId}`;

export function readPosition(projectId: number): View | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyOf(projectId)) ?? "null");
    if (!value || typeof value !== "object") return null;
    const { x, y, z } = value as Record<string, unknown>;
    return [x, y, z].every((n) => typeof n === "number" && Number.isFinite(n)) ? { x, y, z } as View : null;
  } catch {
    return null;
  }
}

export function writePosition(projectId: number, view: View) {
  try {
    localStorage.setItem(keyOf(projectId), JSON.stringify(view));
  } catch {
    /* storage unavailable: the position lasts until the page is left */
  }
}
