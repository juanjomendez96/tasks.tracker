import { useCallback, useState } from "react";

// Which My tasks groups this person folded or opened (TT-068): a view preference kept in this browser
// only, never on the server or in the URL. Keys are `board:<id>` and `due:<bucket>`; a key that is not
// stored takes the group's default. Storage can be missing, blocked or hold an old value, so every access
// is guarded and a bad value means "the defaults".

type Folds = Record<string, boolean>;
const keyOf = (username: string) => `tt.home.groups.${username}`;

function read(username: string): Folds {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyOf(username)) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === "boolean"));
  } catch {
    return {};
  }
}

function write(username: string, folds: Folds) {
  try {
    localStorage.setItem(keyOf(username), JSON.stringify(folds));
  } catch {
    /* storage unavailable: the choice lasts until the page is left */
  }
}

export function useFoldedGroups(username: string) {
  const [folds, setFolds] = useState<Folds>(() => read(username));
  const [owner, setOwner] = useState(username);
  if (owner !== username) {
    // Another account signed in on this page: its own folds.
    setOwner(username);
    setFolds(read(username));
  }
  const set = useCallback(
    (keys: string[], folded: boolean) =>
      setFolds((now) => {
        const next = { ...now };
        for (const key of keys) next[key] = folded;
        write(username, next);
        return next;
      }),
    [username],
  );
  const isFolded = (key: string, byDefault: boolean) => folds[key] ?? byDefault;
  return { isFolded, set };
}
