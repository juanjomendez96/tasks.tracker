import { expect, test } from "@playwright/test";
import { COLUMNS, columnOf, initialBoard, reduce } from "../../../site/src/board";

// Unit tests of the mini board's reducer: no page. REQ-TT-077-03, -04 and -05.

test("TEST-TT-077-03 verifies REQ-TT-077-03: a move puts the card at the end of the column", () => {
  const start = initialBoard();
  const out = reduce(start, { type: "move", id: "MER-014", column: "progress" });
  expect(out.refused).toBeUndefined();
  expect(columnOf(out.board, "MER-014")).toBe("progress");
  expect(out.board.order.progress.at(-1)).toBe("MER-014");
  expect(out.board.order.backlog).not.toContain("MER-014");
  expect(out.message).toBe("MER-014 moved to In Progress");
  expect(columnOf(start, "MER-014")).toBe("backlog"); // the reducer does not mutate
});

test("TEST-TT-077-03 verifies REQ-TT-077-03: a move can set the place inside a column", () => {
  const out = reduce(initialBoard(), { type: "move", id: "MER-015", column: "backlog", index: 0 });
  expect(out.board.order.backlog[0]).toBe("MER-015");
});

test("TEST-TT-077-03 verifies REQ-TT-077-03: the four columns of the app's demo", () => {
  expect(COLUMNS.map((c) => c.name)).toEqual(["Backlog", "In Progress", "Review", "Done"]);
});

test("TEST-TT-077-04 verifies REQ-TT-077-04: Done refuses a card without an output and says why", () => {
  const start = initialBoard();
  const out = reduce(start, { type: "move", id: "MER-011", column: "done" });
  expect(out.refused).toBe("Can't move MER-011 to Done: add an output");
  expect(out.board).toEqual(start);
  expect(out.message).toBe(out.refused);
});

test("TEST-TT-077-04 verifies REQ-TT-077-04: Done accepts a card that has an output", () => {
  const out = reduce(initialBoard(), { type: "move", id: "MER-009", column: "done" });
  expect(out.refused).toBeUndefined();
  expect(columnOf(out.board, "MER-009")).toBe("done");
});

test("TEST-TT-077-04 verifies REQ-TT-077-04: an unknown card is refused", () => {
  const out = reduce(initialBoard(), { type: "move", id: "MER-999", column: "review" });
  expect(out.refused).toBe("There is no task MER-999");
});

test("TEST-TT-077-05 verifies REQ-TT-077-05: comments, subtasks and outputs belong to the card", () => {
  let b = initialBoard();
  b = reduce(b, { type: "comment", id: "MER-011", author: "user", text: "Looks good." }).board;
  expect(b.cards["MER-011"].comments.at(-1)).toEqual({ author: "user", text: "Looks good." });
  const before = b.cards["MER-011"].subtasks[0].done;
  b = reduce(b, { type: "toggleSubtask", id: "MER-011", index: 0 }).board;
  expect(b.cards["MER-011"].subtasks[0].done).toBe(!before);
  b = reduce(b, { type: "setOutput", id: "MER-011", output: "Three emails, ready to send." }).board;
  expect(reduce(b, { type: "move", id: "MER-011", column: "done" }).refused).toBeUndefined();
});

test("TEST-TT-077-05 verifies REQ-TT-077-05: an empty comment is ignored", () => {
  const start = initialBoard();
  expect(reduce(start, { type: "comment", id: "MER-011", author: "user", text: "   " }).board).toEqual(start);
});

test("TEST-TT-077-03 verifies REQ-TT-077-03: create hands out the next key", () => {
  const out = reduce(initialBoard(), { type: "create", title: "Write the press kit", column: "backlog" });
  expect(out.message).toBe("MER-016 created in Backlog");
  expect(out.board.cards["MER-016"].title).toBe("Write the press kit");
  expect(columnOf(out.board, "MER-016")).toBe("backlog");
  expect(reduce(out.board, { type: "create", title: "Next", column: "backlog" }).board.cards["MER-017"]).toBeDefined();
});
