import { useCallback, useState } from "react";

// Whose agents this person folded or unfolded on the Sessions page (TT-061): a view preference kept in
// this browser only, per account, like collapsed board columns (TT-013). Only explicit choices are kept,
// so a session without one follows the default (expanded while an agent runs). Storage can be missing,
// blocked or hold an old value: every access is guarded, and a bad value means "no choices".

type Choices = Record<string, boolean>;
// Session ids are integer keys, which JSON objects keep in ascending order: the newest sessions' choices
// are kept, and those of the oldest dropped past this many.
const KEEP = 500;
const keyOf = (username: string) => `tt.sessions.agents.${username}`;

function read(username: string): Choices {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyOf(username)) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === "boolean"));
  } catch {
    return {};
  }
}

function write(username: string, choices: Choices) {
  try {
    localStorage.setItem(keyOf(username), JSON.stringify(Object.fromEntries(Object.entries(choices).slice(-KEEP))));
  } catch {
    /* storage unavailable: the choice lasts until the page is left */
  }
}

export function useAgentsExpanded(username: string) {
  const [choices, setChoices] = useState<Choices>(() => read(username));
  const save = useCallback(
    (change: Choices) =>
      setChoices((now) => {
        const next = { ...now, ...change };
        write(username, next);
        return next;
      }),
    [username],
  );
  /** The person's choice, else expanded only while one of the agents is running. */
  const isExpanded = (id: number, running: boolean) => choices[id] ?? running;
  return {
    isExpanded,
    toggle: (id: number, running: boolean) => save({ [id]: !isExpanded(id, running) }),
    setAll: (ids: number[], value: boolean) => save(Object.fromEntries(ids.map((id) => [id, value]))),
  };
}
