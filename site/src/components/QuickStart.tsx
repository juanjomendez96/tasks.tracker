import { useState } from "react";
import { STEPS_START } from "../content";

async function copy(text: string, source: HTMLElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Plain http on a LAN address has no Clipboard API: select the text so Ctrl+C works.
    if (source) {
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    return false;
  }
}

function CodeBlock({ code, label }: { code: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  return (
    <div className="code">
      <pre>
        <code>{code}</code>
      </pre>
      <button
        type="button"
        className="btn btn-ghost copy"
        aria-label={`Copy ${label}`}
        onClick={async (e) => {
          const block = e.currentTarget.parentElement?.querySelector("code") ?? null;
          setState((await copy(code, block)) ? "copied" : "manual");
          setTimeout(() => setState("idle"), 2500);
        }}
      >
        {state === "copied" ? "Copied" : state === "manual" ? "Press Ctrl+C" : "Copy"}
      </button>
      <span className="sr-only" aria-live="polite">
        {state === "copied" ? "Copied to the clipboard" : state === "manual" ? "Selected. Press Ctrl+C to copy." : ""}
      </span>
    </div>
  );
}

const LABELS = ["the start command", "the address", "the Claude Code commands"];

export function QuickStart() {
  return (
    <section id="quick-start" className="section band" aria-labelledby="qs-h">
      <div className="container">
        <h2 id="qs-h">Quick start</h2>
        <p className="lead">Three steps from a fresh clone to Claude working on your board.</p>
        <ol className="steps">
          {STEPS_START.map((s, i) => (
            <li key={s.title}>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <CodeBlock code={s.code} label={LABELS[i]} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
