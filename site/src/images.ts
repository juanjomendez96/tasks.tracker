// The pictures are the screenshots of `make screenshots` (demo project "Meridian", invented names),
// served as they are (REQ-TT-077-09). Sizes are explicit so the page never jumps while they load.
import analytics from "../../code-docs/assets/analytics.png";
import boardDark from "../../code-docs/assets/board-dark.png";
import boardLight from "../../code-docs/assets/board-light.png";
import canvas from "../../code-docs/assets/canvas.png";
import claudeSessions from "../../code-docs/assets/claude-sessions.png";
import home from "../../code-docs/assets/home.png";
import ideasBoard from "../../code-docs/assets/ideas-board.png";
import phoneBoard from "../../code-docs/assets/phone-board.png";
import roadmap from "../../code-docs/assets/roadmap.png";
import taskDialog from "../../code-docs/assets/task-dialog.png";

export type Picture = { src: string; width: number; height: number };
const wide = (src: string): Picture => ({ src, width: 1440, height: 900 });

export const IMAGES = {
  boardLight: wide(boardLight),
  boardDark: wide(boardDark),
  home: wide(home),
  ideasBoard: wide(ideasBoard),
  taskDialog: wide(taskDialog),
  roadmap: wide(roadmap),
  analytics: wide(analytics),
  canvas: wide(canvas),
  claudeSessions: wide(claudeSessions),
  phoneBoard: { src: phoneBoard, width: 780, height: 1688 } satisfies Picture,
};
