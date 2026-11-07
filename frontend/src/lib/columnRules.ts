/**
 * The 19 column rules (TT-056) as the editor shows them: labels, what their value is and the value a rule
 * gets when it is turned on (D13). No rule logic lives here: the server decides every move and tells each
 * task which columns it may not enter (`Task.refused`). The ids must match `RULES` in
 * backend/app/services/column_rules.py (tests/test_column_rules_ids.py checks it).
 */
import type { ColumnRules } from "./types";

export type RuleValue ="none" | "min_length" | "dates" | "tags" | "fields" | "columns" | "limit" | "roles";

export interface RuleInfo {
  id: string;
  label: string;
  /** What a task needs, in a few words. */
  hint: string;
  value: RuleValue;
  /** The columns are those a task may not leave, not enter. */
  leaving?: boolean;
}

export const COLUMN_RULES: RuleInfo[] = [
  { id: "output", label: "Output", hint: "The task has an output.", value: "none" },
  { id: "assignee", label: "Assignee", hint: "Someone is assigned.", value: "none" },
  { id: "description", label: "Description", hint: "It has a description, optionally of a minimum length.", value: "min_length" },
  { id: "dates", label: "Dates", hint: "It has a due date, a start date, or both.", value: "dates" },
  { id: "priority", label: "Priority", hint: "Its priority is not the default (medium).", value: "none" },
  { id: "tag", label: "Tag", hint: "It has a tag, or one of the listed tags.", value: "tags" },
  { id: "milestone", label: "Milestone", hint: "It is in a milestone.", value: "none" },
  { id: "fields", label: "Custom fields", hint: "The listed custom fields have a value.", value: "fields" },
  { id: "pull_request", label: "Pull request", hint: "A pull request is linked.", value: "none" },
  { id: "comment", label: "Comment", hint: "It has at least one comment.", value: "none" },
  { id: "not_blocked", label: "Not blocked", hint: "No open task blocks it.", value: "none" },
  { id: "subtasks_done", label: "Subtasks done", hint: "All its subtasks are in a done column.", value: "none" },
  { id: "parent_not_done", label: "Parent not done", hint: "A subtask's parent is not in a done column.", value: "none" },
  { id: "allowed_from", label: "Allowed from", hint: "It comes from one of the listed columns.", value: "columns" },
  { id: "no_reopening", label: "No reopening", hint: "Tasks cannot leave these columns.", value: "none", leaving: true },
  { id: "hard_wip", label: "Hard limit", hint: "The column's WIP limit refuses moves instead of warning.", value: "none" },
  { id: "per_person", label: "Per-person limit", hint: "One assignee has at most this many tasks in the column.", value: "limit" },
  { id: "roles", label: "Roles", hint: "Only these project roles may move tasks into the column.", value: "roles" },
  { id: "not_assignee", label: "Not the assignee", hint: "Someone other than the assignee moves it (four eyes).", value: "none" },
];

/** The value a rule gets when it is turned on, so that every click saves a valid rule (D13). */
export function defaultValue(rule: RuleInfo, ctx: { columnIds: number[]; fieldKeys: string[]; column: number }): unknown {
  switch (rule.value) {
    case "dates":
      return "due";
    case "tags":
      return [];
    case "fields":
      return ctx.fieldKeys;
    case "columns":
      return ctx.columnIds.filter((id) => id !== ctx.column);
    case "limit":
      return 3;
    case "roles":
      return ["admin", "editor"];
    default:
      return null;
  }
}

/** Whether the rule can be turned on at all (the field rule needs a custom field to name). */
export const canTurnOn = (rule: RuleInfo, ctx: { columnIds: number[]; fieldKeys: string[] }) =>
  rule.value === "fields" ? ctx.fieldKeys.length > 0 : rule.value === "columns" ? ctx.columnIds.length > 1 : true;

// --- Words for the editor, the save summary and the skip warning (TT-067) ----------------------------
// Wording only: the server still decides every move.

/** The board's columns in order and the project's field labels: what a rule's words name. */
export interface Words {
  lanes: { id: number; name: string }[];
  fieldLabels: Record<string, string>;
}

/** How a task falls short of each rule about the task itself (scope D7); only these get the
 * "and every column after it" shortcut and the skip warning. */
const WITHOUT: Record<string, string> = {
  output: "without an output",
  assignee: "without an assignee",
  description: "without a description",
  dates: "without the dates",
  priority: "with the default priority",
  tag: "without a tag",
  milestone: "outside a milestone",
  fields: "without those fields",
  pull_request: "without a pull request",
  comment: "without a comment",
  not_blocked: "while blocked",
  subtasks_done: "with open subtasks",
  parent_not_done: "under a done parent",
};

/** A rule about the task itself, which a task can dodge by skipping a column. */
export const aboutTheTask = (rule: RuleInfo) => rule.id in WITHOUT;

const names = (ids: number[], w: Words) => w.lanes.filter((l) => ids.includes(l.id)).map((l) => l.name);
const list = (items: string[]) => items.join(", ");
const and = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** A rule's value in words, as the server says it in the history (`_value_text` in column_rules.py). */
export function valueText(rule: RuleInfo, value: unknown, w: Words): string | null {
  switch (rule.value) {
    case "min_length":
      return value ? `at least ${value} characters` : null;
    case "dates":
      return value === "due" ? "a due date" : value === "start" ? "a start date" : "both dates";
    case "tags":
      return (value as string[] | null)?.length ? list(value as string[]) : "any tag";
    case "fields":
      return list(((value as string[]) ?? []).map((k) => w.fieldLabels[k] ?? k));
    case "columns":
      return `from ${list(names((value as number[]) ?? [], w))}`;
    case "limit":
      return `${value} per person`;
    case "roles":
      return list(((value as string[]) ?? []).map((r) => `${r}s`));
    default:
      return null;
  }
}

/** What a task must have to enter, for the rules about the task. */
function need(rule: RuleInfo, value: unknown, w: Words): string {
  switch (rule.id) {
    case "output":
      return "have an output";
    case "assignee":
      return "have an assignee";
    case "description":
      return value ? `have a description of at least ${value} characters` : "have a description";
    case "dates":
      return value === "due" ? "have a due date" : value === "start" ? "have a start date" : "have a start date and a due date";
    case "priority":
      return "have a priority other than medium";
    case "tag":
      return (value as string[] | null)?.length ? `have one of the tags ${list(value as string[])}` : "have a tag";
    case "milestone":
      return "be in a milestone";
    case "fields":
      return `have a value in ${valueText(rule, value, w)}`;
    case "pull_request":
      return "have a linked pull request";
    case "comment":
      return "have a comment";
    case "not_blocked":
      return "not be blocked by an open task";
    case "subtasks_done":
      return "have all its subtasks done";
    default:
      return "not have a parent that is already done";
  }
}

/** One sentence saying what a rule that is on asks (REQ-TT-067-07). */
export function meaning(rule: RuleInfo, conf: { columns: number[]; value: unknown }, w: Words): string {
  const cols = list(names(conf.columns, w));
  if (aboutTheTask(rule)) return `A task must ${need(rule, conf.value, w)} to enter ${cols}.`;
  switch (rule.id) {
    case "allowed_from":
      return `A task can enter ${cols} only ${valueText(rule, conf.value, w)}.`;
    case "no_reopening":
      return `Tasks cannot leave ${cols}.`;
    case "hard_wip":
      return `A task cannot enter ${cols} while the column is at its WIP limit.`;
    case "per_person":
      return `An assignee can have at most ${conf.value} tasks in each of ${cols}.`;
    case "roles":
      return `Only ${and(((conf.value as string[]) ?? []).map((r) => `${r}s`))} can move tasks into ${cols}.`;
    default:
      return `Someone other than its assignee must move a task into ${cols}.`;
  }
}

/** The warning for a rule about the task that covers a column but not one after it (REQ-TT-067-09). */
export function skipWarning(rule: RuleInfo, conf: { columns: number[] } | undefined, w: Words): string | null {
  if (!conf || !aboutTheTask(rule)) return null;
  const covered = w.lanes.map((l) => conf.columns.includes(l.id));
  const first = covered.indexOf(true);
  const open = w.lanes.filter((_, i) => i > first && !covered[i]);
  if (first < 0 || !open.length) return null;
  const firstOpen = w.lanes.indexOf(open[0]);
  const skipped = w.lanes.filter((_, i) => i < firstOpen && covered[i]).map((l) => l.name);
  return `Tasks can still reach ${and(open.map((l) => l.name))} ${WITHOUT[rule.id]} by skipping ${and(skipped)}.`;
}

/** The rules with `column` and every column after it added to `rule` (REQ-TT-067-08). */
export function fromOn(rules: ColumnRules, rule: RuleInfo, column: number, w: Words): ColumnRules {
  const start = w.lanes.findIndex((l) => l.id === column);
  const later = w.lanes.slice(start).map((l) => l.id);
  const current = rules[rule.id];
  const ctx = { columnIds: w.lanes.map((l) => l.id), fieldKeys: Object.keys(w.fieldLabels), column };
  const columns = w.lanes.map((l) => l.id).filter((id) => later.includes(id) || current?.columns.includes(id));
  return { ...rules, [rule.id]: { columns, value: current ? current.value : defaultValue(rule, ctx) } };
}

/** Rules in a form that compares equal whatever the order of their keys and lists (the server orders
 * roles its own way). */
const canonical = (rules: ColumnRules) =>
  JSON.stringify(
    Object.keys(rules)
      .sort()
      .map((id) => {
        const { columns, value } = rules[id];
        const v = Array.isArray(value) ? [...value].sort() : (value ?? null);
        return [id, [...columns].sort((a, b) => a - b), v];
      }),
  );
export const sameRules = (a: ColumnRules, b: ColumnRules) => canonical(a) === canonical(b);

/** Every difference between the saved rules and the draft, in plain words, as Save lists them:
 * turned on, then changed, then turned off, each in the rules' order (REQ-TT-067-04). */
export function diffLines(saved: ColumnRules, draft: ColumnRules, w: Words): string[] {
  const on: string[] = [];
  const changed: string[] = [];
  const off: string[] = [];
  for (const rule of COLUMN_RULES) {
    const before = saved[rule.id];
    const after = draft[rule.id];
    if (after && !before) {
      const value = valueText(rule, after.value, w);
      on.push(`Turn on ${rule.label}${value ? ` (${value})` : ""} for ${list(names(after.columns, w))}`);
    } else if (before && !after) {
      off.push(`Turn off ${rule.label} on ${list(names(before.columns, w))}`);
    } else if (before && after) {
      const added = names(after.columns.filter((c) => !before.columns.includes(c)), w);
      const removed = names(before.columns.filter((c) => !after.columns.includes(c)), w);
      if (added.length) changed.push(`${rule.label}: add ${list(added)}`);
      if (removed.length) changed.push(`${rule.label}: remove ${list(removed)}`);
      const was = valueText(rule, before.value, w);
      const now = valueText(rule, after.value, w);
      if (was !== now) changed.push(`${rule.label}: ${now ?? "no value"} instead of ${was ?? "no value"}`);
    }
  }
  return [...on, ...changed, ...off];
}
