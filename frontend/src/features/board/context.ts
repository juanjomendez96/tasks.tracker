import { createContext, useContext } from "react";
import type { FieldDef } from "@/lib/types";

/** Project-wide display data the cards need (custom fields, tag colours). */
export interface BoardContextValue {
  fields: FieldDef[];
  tagColors: Record<string, string | null>;
  projectSlug: string;
}

export const BoardContext = createContext<BoardContextValue>({
  fields: [],
  tagColors: {},
  projectSlug: "",
});
export const useBoardContext = () => useContext(BoardContext);
