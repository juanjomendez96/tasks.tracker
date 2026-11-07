/**
 * The last tasks whose dialog this person opened in this browser, for the ⌘K palette (TT-046).
 * Kept in localStorage under a key per account, so that another account in the same browser never
 * sees them. Storage can be blocked or hold anything: every access is guarded and checked.
 */
export interface RecentTask {
  id: number;
  key: string;
  title: string;
  project_slug: string;
  board_slug: string;
}

const LIMIT = 5;
const storageKey = (username: string) => `tt.recent.${username}`;

const isRecent = (v: unknown): v is RecentTask => {
  const r = v as RecentTask;
  return (
    !!r &&
    typeof r.id === "number" &&
    [r.key, r.title, r.project_slug, r.board_slug].every((s) => typeof s === "string")
  );
};

export function recentTasks(username: string): RecentTask[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(username)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isRecent).slice(0, LIMIT) : [];
  } catch {
    return []; // blocked storage or a broken value: no Recent
  }
}

export function rememberTask(username: string, task: RecentTask) {
  const next = [task, ...recentTasks(username).filter((t) => t.id !== task.id)].slice(0, LIMIT);
  try {
    localStorage.setItem(storageKey(username), JSON.stringify(next));
  } catch {
    /* storage blocked: Recent just stays empty */
  }
}
