/**
 * The 19 column rules (TT-056) as the editor shows them: labels, what their value is and the value a rule
 * gets when it is turned on (D13). No rule logic lives here: the server decides every move and tells each
 * task which columns it may not enter (`Task.refused`). The ids must match `RULES` in
 * backend/app/services/column_rules.py (tests/test_column_rules_ids.py checks it).
 */
export type RuleValue = "none" | "min_length" | "dates" | "tags" | "fields" | "columns" | "limit" | "roles";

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
  { id: "hard_wip", label: "Hard WIP limit", hint: "The column's WIP limit refuses moves instead of warning.", value: "none" },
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
