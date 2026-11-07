import { type RefObject, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** The lanes (not "Add column") inside the lanes box, in board order. */
const lanesOf = (box: HTMLElement, count: number) => Array.from(box.children).slice(0, count) as HTMLElement[];

/**
 * On a phone the board shows one column at a time (TT-052): this row names every column with the number
 * of tasks it shows, marks the one in view, and scrolls to the one picked.
 */
export function ColumnSwitcher({
  columns,
  lanes,
}: {
  /** A board's columns, or the ideas board's statuses (TT-058): a name and the items it shows. */
  columns: { id: number | string; name: string; tasks: unknown[] }[];
  lanes: RefObject<HTMLDivElement | null>;
}) {
  const [current, setCurrent] = useState(0);

  // The current column is the lane whose left edge is nearest the box's left padding.
  useEffect(() => {
    const box = lanes.current;
    if (!box) return;
    const onScroll = () => {
      const left = box.getBoundingClientRect().left + parseFloat(getComputedStyle(box).paddingLeft);
      const distances = lanesOf(box, columns.length).map((lane) => Math.abs(lane.getBoundingClientRect().left - left));
      setCurrent(distances.indexOf(Math.min(...distances)));
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => box.removeEventListener("scroll", onScroll);
  }, [lanes, columns.length]);

  const show = (index: number) => {
    const box = lanes.current;
    if (!box) return;
    setCurrent(index);
    lanesOf(box, columns.length)[index]?.scrollIntoView({ inline: "start", block: "nearest" });
  };

  return (
    <nav aria-label="Columns" className="flex gap-1 overflow-x-auto px-3 pb-2">
      {columns.map((column, i) => (
        <button
          key={column.id}
          type="button"
          aria-current={i === current ? "true" : undefined}
          onClick={() => show(i)}
          className={cn(
            "flex min-h-11 shrink-0 items-center gap-1.5 rounded-chip px-3 whitespace-nowrap",
            i === current ? "bg-surface font-medium text-ink shadow-[0_1px_0_var(--line)]" : "text-ink-soft",
          )}
        >
          {column.name}{" "}
          <span className="text-xs text-ink-soft">{column.tasks.length}</span>
        </button>
      ))}
    </nav>
  );
}
