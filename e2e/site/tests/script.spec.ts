import { expect, test } from "@playwright/test";
import { columnOf } from "../../../site/src/board";
import { demoReduce, initialDemo } from "../../../site/src/demo";
import { STEPS, actionFor, callText } from "../../../site/src/script";

// Unit tests of the "Claude at work" script and the demo reducer: no page. REQ-TT-077-06.

test("TEST-TT-077-06 verifies REQ-TT-077-06: the script uses the four tools of the brief", () => {
  expect(new Set(STEPS.map((s) => s.tool))).toEqual(
    new Set(["create_task", "move_task", "add_comment", "update_task"]),
  );
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: every tool maps to the reducer action of its kind", () => {
  const kinds = { create_task: "create", move_task: "move", add_comment: "comment", update_task: "setOutput" } as const;
  for (const step of STEPS) expect(actionFor(step).type).toBe(kinds[step.tool]);
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: the call text is the MCP call", () => {
  expect(callText(STEPS[0])).toMatch(/^create_task\(title="[^"]+", column="Backlog"/);
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: replaying the script ends with the task in Done, one step refused", () => {
  let d = initialDemo();
  for (let i = 0; i < STEPS.length; i++) d = demoReduce(d, { type: "step" });
  expect(d.cursor).toBe(STEPS.length);
  expect(d.lines).toHaveLength(STEPS.length);
  expect(d.lines.filter((l) => l.refused)).toHaveLength(1);
  expect(d.lines.find((l) => l.refused)?.call).toMatch(/^move_task/);
  expect(columnOf(d.board, "MER-016")).toBe("done");
  expect(d.board.cards["MER-016"].output).not.toBe("");
  expect(d.board.cards["MER-016"].comments.at(-1)?.author).toBe("claude");
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: the terminal says what the board did", () => {
  let d = initialDemo();
  d = demoReduce(d, { type: "step" });
  expect(d.lines[0].result).toBe("MER-016 created in Backlog");
  expect(d.notice).toBe(d.lines[0].result);
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: stepping past the end does nothing; restart resets", () => {
  let d = initialDemo();
  for (let i = 0; i < STEPS.length + 3; i++) d = demoReduce(d, { type: "step" });
  expect(d.cursor).toBe(STEPS.length);
  d = demoReduce(d, { type: "restart" });
  expect(d).toEqual(initialDemo());
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: a visitor's move and Claude's steps share one board", () => {
  let d = initialDemo();
  d = demoReduce(d, { type: "user", action: { type: "move", id: "MER-014", column: "review" } });
  expect(columnOf(d.board, "MER-014")).toBe("review");
  expect(d.cursor).toBe(0);
  d = demoReduce(d, { type: "step" });
  expect(d.board.cards["MER-014"]).toBeDefined();
});
