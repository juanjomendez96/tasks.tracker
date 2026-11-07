import type { FieldDef, Filters, Priority, Task } from "./types";

export const PRIORITIES: Priority[] = ["low", "medium", "high", "urgent"];

const DAY = 86_400_000;

/** True when no filter is set. */
export const isEmpty = (f: Filters) =>
  !f.q &&
  !f.priority?.length &&
  !f.tags?.length &&
  !f.source &&
  !f.due &&
  !f.assignee &&
  !f.milestone &&
  !Object.keys(f.fields ?? {}).length;

export const countActive = (f: Filters) =>
  [f.q, f.priority?.length, f.tags?.length, f.source, f.due, f.assignee, f.milestone].filter(Boolean).length +
  Object.values(f.fields ?? {}).filter((v) => v.length).length;

function dueMatches(due: Filters["due"], task: Task, now = Date.now()): boolean {
  if (due === "none") return !task.due_date;
  if (!task.due_date) return false;
  const when = new Date(`${task.due_date}T23:59:59`).getTime();
  return due === "overdue" ? when < now : when >= now && when - now <= 7 * DAY;
}

/** `me` is the signed-in username, for the `assignee=me` filter (TT-041). */
function assigneeMatches(wanted: string, task: Task, me: string | undefined): boolean {
  if (wanted === "none") return task.assignee === null;
  return task.assignee !== null && task.assignee === (wanted === "me" ? me : wanted);
}

/** Pure predicate: does the task pass every active filter? (Filters combine with AND.) */
export function matches(task: Task, f: Filters, defs: FieldDef[], me?: string): boolean {
  if (f.q) {
    const hay = `${task.key} ${task.title} ${task.description} ${task.tags.join(" ")}`.toLowerCase();
    if (!hay.includes(f.q.toLowerCase())) return false;
  }
  if (f.priority?.length && !f.priority.includes(task.priority)) return false;
  if (f.tags?.length && !f.tags.every((t) => task.tags.includes(t))) return false;
  if (f.source === "claude" && task.source !== "mcp") return false;
  if (f.source === "me" && task.source === "mcp") return false;
  if (f.due && !dueMatches(f.due, task)) return false;
  if (f.assignee && !assigneeMatches(f.assignee, task, me)) return false;
  if (f.milestone && String(task.milestone_id ?? "none") !== f.milestone) return false;
  for (const [key, wanted] of Object.entries(f.fields ?? {})) {
    const def = defs.find((d) => d.key === key);
    if (!wanted.length || !def) continue;
    // An unset checkbox counts as "false" so it can be filtered on.
    const unset = def.type === "checkbox" ? "false" : "";
    if (!wanted.includes(String(task.fields[key] ?? unset))) return false;
  }
  return true;
}

// --- URL <-> filters (so a filtered board survives reloads and can be linked) ---------------
export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.priority?.length) p.set("priority", f.priority.join(","));
  if (f.tags?.length) p.set("tags", f.tags.join(","));
  if (f.source) p.set("source", f.source);
  if (f.due) p.set("due", f.due);
  if (f.assignee) p.set("assignee", f.assignee);
  if (f.milestone) p.set("milestone", f.milestone);
  for (const [k, v] of Object.entries(f.fields ?? {})) if (v.length) p.set(`f.${k}`, v.join(","));
  return p;
}

export function paramsToFilters(p: URLSearchParams): Filters {
  const list = (key: string) => p.get(key)?.split(",").filter(Boolean);
  const f: Filters = {};
  if (p.get("q")) f.q = p.get("q") as string;
  const priority = list("priority")?.filter((x): x is Priority => PRIORITIES.includes(x as Priority));
  if (priority?.length) f.priority = priority;
  const tags = list("tags");
  if (tags?.length) f.tags = tags;
  const source = p.get("source");
  if (source === "claude" || source === "me") f.source = source;
  const due = p.get("due");
  if (due === "overdue" || due === "week" || due === "none") f.due = due;
  const assignee = p.get("assignee")?.trim().toLowerCase();
  if (assignee) f.assignee = assignee;
  const milestone = p.get("milestone");
  if (milestone === "none" || /^\d+$/.test(milestone ?? "")) f.milestone = milestone as string;
  for (const [key] of p) {
    if (!key.startsWith("f.")) continue;
    const values = list(key);
    if (values?.length) (f.fields ??= {})[key.slice(2)] = values;
  }
  return f;
}

/** Canonical string for a filter set, so a saved view can be recognised when it is applied. */
export const filterKey = (f: Filters): string => [...filtersToParams(f)].sort().join("&");
