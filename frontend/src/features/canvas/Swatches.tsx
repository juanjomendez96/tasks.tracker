import type { NoteColor } from "@/lib/types";
import { cn } from "@/lib/utils";
import { COLORS } from "./palette";

/** The five colours of the canvas as small round buttons. */
export function Swatches({ value, onPick }: { value: NoteColor; onPick: (color: NoteColor) => void }) {
  return (
    <>
      {COLORS.map((c) => (
        <button
          key={c.value}
          type="button"
          aria-label={c.label}
          title={c.label}
          onClick={() => onPick(c.value)}
          className={cn("h-5 w-5 rounded-full border border-ink/20", c.bg, c.value === value && "ring-2 ring-accent")}
        />
      ))}
    </>
  );
}
