import { type Dispatch, type SetStateAction, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMe } from "@/lib/auth";
import {
  type Drafts,
  type PutResult,
  countWithPrefix,
  cachedDrafts,
  putDraft,
  rawDrafts,
  readDrafts,
  removeDraft,
  subscribeDrafts,
} from "@/lib/drafts";

/** This person's drafts, live: this tab's own writes and the other tabs' (TT-072). */
export function useDrafts(): Drafts {
  const username = useMe()?.username;
  const raw = useSyncExternalStore(
    subscribeDrafts,
    () => (username ? rawDrafts(username) : ""),
    () => "",
  );
  return cachedDrafts(raw);
}

/** How many drafts one item has (`task:12:`, `idea:3:`): the dialog's count. */
export const useDraftCount = (prefix: string) => countWithPrefix(useDrafts(), prefix);

export type DraftState = "idle" | "draft" | "saving" | "saved";

/**
 * The draft of one field. `key` names the item and the field (`task:12:description`); without a key this
 * does nothing, so an editor that wants no draft behaves as it always did. `saved` is the field's value on
 * the server now. The draft keeps the saved text it started from (`base`): when the two differ, the saved
 * version changed elsewhere (`stale`) and the draft is left alone.
 */
export function useDraft(key: string | undefined, saved: string) {
  const username = useMe()?.username;
  const drafts = useDrafts();
  const stored = key ? drafts[key] : undefined;
  const [put, setPut] = useState<PutResult>("kept");
  const [phase, setPhase] = useState<"idle" | "saving" | "saved">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const discard = () => {
    if (key && username) removeDraft(username, key);
    setPut("kept");
    setPhase("idle");
  };
  // A draft that now equals the saved text (someone saved the same words) is no draft any more.
  useEffect(() => {
    if (key && username && stored && stored.text === saved) removeDraft(username, key);
  }, [key, username, stored, saved]);

  /** Every keystroke: the typed text becomes (or stays) the draft. */
  const change = (text: string) => {
    if (!key || !username) return;
    setPhase("idle");
    const base = readDrafts(username)[key]?.base ?? saved;
    if (text === saved) discard();
    else setPut(putDraft(username, key, text, base, saved));
  };
  /** Accepts the newer saved version as what the draft is measured against. */
  const keep = () => {
    if (key && username && stored) putDraft(username, key, stored.text, saved, saved);
  };
  /** Wraps the save: "Saving…", then the draft goes and "Saved" shows for a moment; a refusal keeps the draft. */
  const run = (saving: Promise<unknown>) => {
    setPhase("saving");
    return saving.then(
      () => {
        if (key && username) removeDraft(username, key);
        setPhase("saved");
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setPhase("idle"), 2000);
      },
      (error: unknown) => {
        setPhase("idle");
        throw error;
      },
    );
  };

  const state: DraftState = phase !== "idle" ? phase : stored ? "draft" : "idle";
  return {
    enabled: !!key && !!username,
    has: !!stored,
    text: stored?.text ?? saved,
    stale: !!stored && stored.base !== saved,
    state,
    /** False when the browser would not keep the last change (full, blocked, or too large). */
    kept: put === "kept" || put === "removed",
    change,
    discard,
    keep,
    run,
  };
}

export type DraftField = ReturnType<typeof useDraft>;

/**
 * A box that starts empty and whose text is a draft (a new comment, a new item's title): the text is the
 * box's own state, written through to the store on every change, and starts from the stored draft.
 */
export function useDraftText(key: string | undefined) {
  const field = useDraft(key, "");
  const [text, setLocal] = useState(field.text);
  const latest = useRef(text);
  latest.current = text;
  // A state setter in shape (an image's markdown arrives later and asks for the text it finds then).
  const setText: Dispatch<SetStateAction<string>> = (action) => {
    const next = typeof action === "function" ? action(latest.current) : action;
    latest.current = next;
    setLocal(next);
    field.change(next);
  };
  return { text, setText, field, discard: () => (field.discard(), setLocal("")) };
}
