import { useEffect, useId, useRef, useState } from "react";
import { type Action, type Card, columnName, type ColumnId } from "../board";

type Props = { card: Card; column: ColumnId; notice: string; onAction: (a: Action) => void; onClose: () => void };

/** A small task view on the native <dialog>: focus stays inside, Escape closes, focus returns to the card. */
export function TaskDialog({ card, column, notice, onAction, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const comment = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal(); // unmounting takes it out of the top layer
  }, []);

  return (
    <dialog
      ref={ref}
      className="task-dialog"
      aria-labelledby={`${comment}-t`}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <div className="task-body">
        <div className="task-head">
          <p className="key">
            {card.id} <span aria-hidden="true">/</span> {columnName(column)}
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => ref.current?.close()}>
            Close
          </button>
        </div>
        <h3 id={`${comment}-t`}>{card.title}</h3>
        <p>{card.description}</p>

        <h4>Output</h4>
        {card.output ? (
          <p className="output">{card.output}</p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (result.trim()) onAction({ type: "setOutput", id: card.id, output: result.trim() });
              setResult("");
            }}
          >
            <label htmlFor={`${comment}-o`}>Set an output</label>
            <textarea id={`${comment}-o`} rows={2} value={result} onChange={(e) => setResult(e.target.value)} />
            <p className="muted">What this task produced. Done needs one.</p>
            <button type="submit" className="btn btn-ghost">
              Save output
            </button>
          </form>
        )}

        <h4>Subtasks</h4>
        {card.subtasks.length === 0 ? (
          <p className="muted">No subtasks.</p>
        ) : (
          <ul className="subtasks">
            {card.subtasks.map((s, i) => (
              <li key={s.title}>
                <label>
                  <input type="checkbox" checked={s.done} onChange={() => onAction({ type: "toggleSubtask", id: card.id, index: i })} />
                  {s.title}
                </label>
              </li>
            ))}
          </ul>
        )}

        <h4>Comments</h4>
        {card.comments.length === 0 && <p className="muted">No comments yet.</p>}
        <ul className="comments">
          {card.comments.map((c, i) => (
            <li key={i} data-author={c.author}>
              <strong>{c.author === "claude" ? "Claude" : "You"}</strong>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAction({ type: "comment", id: card.id, author: "user", text });
            setText("");
          }}
        >
          <label htmlFor={`${comment}-c`}>Add a comment</label>
          <textarea id={`${comment}-c`} rows={2} value={text} onChange={(e) => setText(e.target.value)} />
          <p className="muted">Stays on this page until you reload it. Nothing is sent anywhere.</p>
          <button type="submit" className="btn btn-primary">
            Add comment
          </button>
        </form>
        <p className="notice" role="status">
          {notice}
        </p>
      </div>
    </dialog>
  );
}
