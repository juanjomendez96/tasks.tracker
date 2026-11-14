import { useEffect, useReducer, useState } from "react";
import { type Action, columnOf } from "../board";
import { demoReduce, initialDemo } from "../demo";
import { STEPS } from "../script";
import { BoardView } from "./Board";
import { TaskDialog } from "./TaskDialog";
import { Terminal } from "./Terminal";

/** How it works: the mini board and the scripted session, one state (REQ-TT-077-03 to -06). */
export function Demo() {
  const [demo, dispatch] = useReducer(demoReduce, undefined, initialDemo);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  // The visitor starts the session; nothing runs by itself (also under reduced motion).
  useEffect(() => {
    if (!playing) return;
    if (demo.cursor >= STEPS.length) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => dispatch({ type: "step" }), demo.cursor === 0 ? 200 : 1000);
    return () => clearTimeout(timer);
  }, [playing, demo.cursor]);

  const act = (action: Action) => dispatch({ type: "user", action });
  const card = open ? demo.board.cards[open] : undefined;

  return (
    <section id="demo" className="section band" aria-labelledby="demo-h">
      <div className="container">
        <h2 id="demo-h">How it works</h2>
        <p className="lead">
          Drag a card, or use the menu on it. Done accepts only cards that have an output. Then press Play and watch
          Claude make the same moves through MCP.
        </p>

        <div className="demo-grid">
          <div className="board-wrap" role="region" aria-label="Mini board">
            <BoardView board={demo.board} onAction={act} onOpen={setOpen} />
            <p className="notice" role="status" data-refused={demo.refused || undefined}>
              {demo.notice}
            </p>
          </div>
          <Terminal
            lines={demo.lines}
            cursor={demo.cursor}
            playing={playing}
            onPlay={() => {
              if (demo.cursor >= STEPS.length) dispatch({ type: "restart" });
              setPlaying(true);
            }}
            onPause={() => setPlaying(false)}
            onStep={() => {
              setPlaying(false);
              dispatch({ type: "step" });
            }}
            onRestart={() => {
              setPlaying(false);
              dispatch({ type: "restart" });
            }}
          />
        </div>
        <p className="muted demo-note">Everything here runs in your browser. It resets when you reload, and nothing is sent anywhere.</p>
      </div>
      {card && <TaskDialog card={card} column={columnOf(demo.board, card.id)!} notice={demo.notice} onAction={act} onClose={() => setOpen(null)} />}
    </section>
  );
}
