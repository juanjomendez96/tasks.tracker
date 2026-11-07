import { createContext, useContext } from "react";
import type { Board, FieldDef } from "@/lib/types";

/** Project-wide display data the cards need (custom fields, tag colours). */
export interface BoardContextValue {
  fields: FieldDef[];
  tagColors: Record<string, string | null>;
  projectSlug: string;
  /** The board on screen, for its column rules (TT-056); absent off a board page. */
  board?: Board;
}

export const BoardContext = createContext<BoardContextValue>({
  fields: [],
  tagColors: {},
  projectSlug: "",
});
export const useBoardContext = () => useContext(BoardContext);
