import { useEffect, useRef } from "react";
import { STEPS } from "../script";
import type { Line } from "../demo";

type Props = {
  lines: Line[];
  cursor: number;
  playing: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStep: () => void;
  onRestart: () => void;
};

/** The MCP calls of the scripted session. Plum marks what Claude does, as in the app. */
export function Terminal({ lines, cursor, playing, onPlay, onPause, onStep, onRestart }: Props) {
  const finished = cursor >= STEPS.length;
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Keep the newest call in view.
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines.length]);
  return (
    <div className="terminal">
      <div className="terminal-head">
        <h3>Claude at work</h3>
        <p className="muted">MCP server: tasks-tracker</p>
      </div>
      <div ref={log} className="terminal-log" role="log" aria-live="off" aria-label="Claude session" tabIndex={0}>
        {lines.length === 0 && <p className="muted idle">Press Play and watch Claude work on the board.</p>}
        {lines.map((l, i) => {
          const paren = l.call.indexOf("(");
          return (
            <div key={i} className="line" data-line data-refused={l.refused || undefined}>
              <p className="call">
                <span className="tool">{l.call.slice(0, paren)}</span>
                {l.call.slice(paren)}
              </p>
              <p className="result">{l.refused ? `Refused: ${l.result}` : l.result}</p>
            </div>
          );
        })}
      </div>
      <div className="controls" role="group" aria-label="Session controls">
        <button type="button" className="btn btn-primary" onClick={playing ? onPause : onPlay}>
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onStep} disabled={finished}>
          Step
        </button>
        <button type="button" className="btn btn-ghost" onClick={onRestart}>
          Restart
        </button>
        <span className="progress">
          {Math.min(cursor, STEPS.length)} of {STEPS.length} calls
        </span>
      </div>
    </div>
  );
}
