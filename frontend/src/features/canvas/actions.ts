import { createContext, useContext } from "react";
import type { Note, NoteGroup, NoteGroupPatch, NotePatch } from "@/lib/types";

/** What the canvas items can ask the page to do. One stable object, so items need not re-render. */
export interface CanvasActions {
  select(id: number | null): void;
  edit(id: number | null): void;
  /** Tells whether this person's own move of the note has just been shown (it must not glide). */
  isOwnMove(kind: "note" | "group", id: number): boolean;
  moveStart(e: React.PointerEvent, kind: "note" | "group", id: number): void;
  resizeStart(e: React.PointerEvent, kind: "note" | "group", id: number): void;
  saveNote(id: number, patch: NotePatch): void;
  saveGroup(id: number, patch: NoteGroupPatch): void;
  /** Fetch the canvas again (after a change made outside the page's own bookkeeping). */
  reload(): void;
  askDelete(note: Note): void;
  askDeleteGroup(group: NoteGroup): void;
  openThread(id: number): void;
  makeIdea(note: Note): void;
  makeTask(note: Note): void;
  /** True for a moment after a drag, so the click that ends it is not taken for a real click. */
  justDragged(): boolean;
}

export const CanvasContext = createContext<{
  actions: CanvasActions;
  canWrite: boolean;
  canComment: boolean;
  slug: string;
} | null>(null);

export function useCanvasContext() {
  const ctx = useContext(CanvasContext);
  if (!ctx) throw new Error("outside of the canvas");
  return ctx;
}
