import type { NoteColor } from "@/lib/types";

/** The note colours, as Tailwind classes over the `--note-*` tokens of theme.css. */
export const COLORS: { value: NoteColor; label: string; bg: string; border: string }[] = [
  { value: "yellow", label: "Yellow", bg: "bg-note-yellow", border: "border-note-yellow" },
  { value: "blue", label: "Blue", bg: "bg-note-blue", border: "border-note-blue" },
  { value: "green", label: "Green", bg: "bg-note-green", border: "border-note-green" },
  { value: "pink", label: "Pink", bg: "bg-note-pink", border: "border-note-pink" },
  { value: "grey", label: "Grey", bg: "bg-note-grey", border: "border-note-grey" },
];

export const colorOf = (value: NoteColor) => COLORS.find((c) => c.value === value) ?? COLORS[0];
