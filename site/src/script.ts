// The "Claude at work" script: MCP tool calls, as Claude would make them. A step is only a tool and its
// arguments; `actionFor` turns it into the board reducer's action, so the terminal and the board change
// from the same data (REQ-TT-077-06). The tool names and arguments are those of code-docs/mcp-tools.md.
import { type Action, COLUMNS, type ColumnId } from "./board";

export type Tool = "create_task" | "move_task" | "add_comment" | "update_task";
export type Step = { tool: Tool; args: Record<string, string> };

export const STEPS: Step[] = [
  { tool: "create_task", args: { title: "Write the press kit", column: "Backlog" } },
  { tool: "move_task", args: { task_id: "MER-016", column: "In Progress" } },
  { tool: "add_comment", args: { task_id: "MER-016", text: "Started from the launch checklist. Outline is ready." } },
  { tool: "move_task", args: { task_id: "MER-016", column: "Done" } },
  {
    tool: "update_task",
    args: { task_id: "MER-016", output: "Press kit: one-page summary, logo pack and three customer quotes." },
  },
  { tool: "move_task", args: { task_id: "MER-016", column: "Done" } },
];

function column(name: string): ColumnId {
  const found = COLUMNS.find((c) => c.name === name);
  if (!found) throw new Error(`No column named ${name}`);
  return found.id;
}

export function actionFor(step: Step): Action {
  const a = step.args;
  switch (step.tool) {
    case "create_task":
      return { type: "create", title: a.title, column: column(a.column) };
    case "move_task":
      return { type: "move", id: a.task_id, column: column(a.column) };
    case "add_comment":
      return { type: "comment", id: a.task_id, author: "claude", text: a.text };
    case "update_task":
      return { type: "setOutput", id: a.task_id, output: a.output };
  }
}

export const callText = (step: Step) =>
  `${step.tool}(${Object.entries(step.args)
    .map(([k, v]) => `${k}="${v}"`)
    .join(", ")})`;
