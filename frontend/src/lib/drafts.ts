/**
 * Drafts of what a person is typing into a task or an idea (TT-072, ADR-0017): a per-person, per-browser
 * preference kept in localStorage under `tt.drafts.<username>`, never on the server or in the URL.
 *
 * One JSON object per person, `{ [key]: { text, base, at } }`. A key names the item and the field
 * (`task:12:description`, `idea:3:problem`, `new:idea`); `base` is the saved text the draft started from, so
 * a change made elsewhere can be told from the person's own typing; `at` is when it last changed.
 * Storage can be blocked, full or hold anything, so every access is guarded, every entry is checked, and
 * a bad value means "no drafts". Plain TypeScript with no imports, so a test can run it in Node.
 */
export interface Draft {
  text: string;
  base: string;
  at: number;
}
export type Drafts = Record<string, Draft>;

export const LIMITS = { chars: 100_000, count: 50, days: 30 } as const;
const DAY = 86_400_000;

export const storageKey = (username: string) => `tt.drafts.${username}`;

const isDraft = (v: unknown): v is Draft => {
  const d = v as Draft;
  return !!d && typeof d.text === "string" && typeof d.base === "string" && Number.isFinite(d.at);
};

/** The stored text itself ("" when none): a stable snapshot for `useSyncExternalStore`. */
export function rawDrafts(username: string): string {
  try {
    return localStorage.getItem(storageKey(username)) ?? "";
  } catch {
    return ""; // blocked storage: no drafts
  }
}

/** The drafts in stored text, without the ones past 30 days or beyond the 50 most recent. */
export function parseDrafts(raw: string, now = Date.now()): Drafts {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw || "{}");
  } catch {
    return {}; // a broken value: no drafts
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const fresh = Object.entries(parsed).filter(
    (e): e is [string, Draft] =>
      isDraft(e[1]) && e[1].text.length <= LIMITS.chars && now - e[1].at <= LIMITS.days * DAY,
  );
  fresh.sort((a, b) => b[1].at - a[1].at);
  return Object.fromEntries(fresh.slice(0, LIMITS.count));
}

export const readDrafts = (username: string, now = Date.now()): Drafts => parseDrafts(rawDrafts(username), now);

// Every card and row asks for the drafts to know whether to show its marker: one parse per stored text,
// shared by all of them. The result is read only (writers use `readDrafts`, which parses afresh).
let last: { raw: string; drafts: Drafts } = { raw: "", drafts: {} };
export function cachedDrafts(raw: string): Drafts {
  if (last.raw !== raw) last = { raw, drafts: Object.freeze(parseDrafts(raw)) as Drafts };
  return last.drafts;
}

/** Stores the whole set; false when the browser refuses. */
function write(username: string, drafts: Drafts): boolean {
  try {
    if (Object.keys(drafts).length === 0) localStorage.removeItem(storageKey(username));
    else localStorage.setItem(storageKey(username), JSON.stringify(drafts));
  } catch {
    return false;
  }
  changed();
  return true;
}

export type PutResult = "kept" | "removed" | "too-large" | "unavailable";

/**
 * Keeps `text` as the draft for `key`, which started from the saved text `base`. `saved` is the saved text
 * now (the same as `base` unless it changed elsewhere meanwhile): text equal to it (so an empty comment) is
 * no draft and removes it. A text over the size limit is refused (the earlier draft stays), never cut.
 */
export function putDraft(
  username: string,
  key: string,
  text: string,
  base: string,
  saved = base,
  now = Date.now(),
): PutResult {
  if (text.length > LIMITS.chars) return "too-large";
  const drafts = readDrafts(username, now);
  if (text === saved) {
    delete drafts[key];
    write(username, drafts);
    return "removed";
  }
  drafts[key] = { text, base, at: now };
  return write(username, drafts) ? "kept" : "unavailable";
}

export function removeDraft(username: string, key: string) {
  const drafts = readDrafts(username);
  if (key in drafts) {
    delete drafts[key];
    write(username, drafts);
  }
}

/** Every draft of one item, e.g. `task:12:` when the task is deleted. */
export function removeDraftsWithPrefix(username: string, prefix: string) {
  const drafts = readDrafts(username);
  const keep = Object.fromEntries(Object.entries(drafts).filter(([k]) => !k.startsWith(prefix)));
  if (Object.keys(keep).length !== Object.keys(drafts).length) write(username, keep);
}

/** Sign out: nothing of this person stays in a browser someone else may use (REQ-TT-072-19). */
export function removeAllDrafts(username: string) {
  try {
    localStorage.removeItem(storageKey(username));
  } catch {
    /* storage blocked: there is nothing to remove */
  }
  changed();
}

export const countWithPrefix = (drafts: Drafts, prefix: string) =>
  Object.keys(drafts).filter((k) => k.startsWith(prefix)).length;

// Listeners: this tab's own writes, and the `storage` event for the other tabs.
const listeners = new Set<() => void>();
function changed() {
  for (const l of listeners) l();
}
let watching = false;
export function subscribeDrafts(listener: () => void) {
  listeners.add(listener);
  if (!watching && typeof addEventListener === "function") {
    watching = true;
    addEventListener("storage", (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith("tt.drafts.")) changed();
    });
  }
  return () => listeners.delete(listener);
}
