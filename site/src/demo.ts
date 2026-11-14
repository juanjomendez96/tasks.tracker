// One state for the whole demo: the board, the terminal and the script's place in it. Pure, so the
// tests replay it without a browser.
import { type Action, type Board, initialBoard, reduce } from "./board";
import { STEPS, actionFor, callText } from "./script";

export type Line = { call: string; result: string; refused: boolean };
export type Demo = { board: Board; lines: Line[]; cursor: number; notice: string; refused: boolean };
export type DemoEvent = { type: "user"; action: Action } | { type: "step" } | { type: "restart" };

export const initialDemo = (): Demo => ({ board: initialBoard(), lines: [], cursor: 0, notice: "", refused: false });

export function demoReduce(d: Demo, e: DemoEvent): Demo {
  if (e.type === "restart") return initialDemo();
  if (e.type === "user") {
    const out = reduce(d.board, e.action);
    return { ...d, board: out.board, notice: out.message, refused: out.refused !== undefined };
  }
  const step = STEPS[d.cursor];
  if (!step) return d;
  const out = reduce(d.board, actionFor(step));
  const refused = out.refused !== undefined;
  return {
    board: out.board,
    lines: [...d.lines, { call: callText(step), result: out.message, refused }],
    cursor: d.cursor + 1,
    notice: out.message,
    refused,
  };
}
