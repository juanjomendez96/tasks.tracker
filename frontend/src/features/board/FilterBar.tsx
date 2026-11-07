import { Search, SlidersHorizontal, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PRIORITIES, countActive } from "@/lib/filters";
import { usePhone } from "@/lib/hooks";
import type { FieldDef, Filters, MilestoneRef, Priority, TagInfo } from "@/lib/types";
import { cn } from "@/lib/utils";

const chip = (on: boolean) =>
  cn(
    "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
    on ? "border-accent bg-accent text-accent-ink" : "border-line text-ink-soft hover:bg-surface-2",
  );

// A select's own background is the browser's white: clear it when off, keep the accent when on.
const selectChip = (on: boolean) => cn(chip(on), !on && "bg-transparent");

function Menu({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  return (
    <details className="relative">
      <summary className={cn(chip(count > 0), "cursor-pointer list-none select-none")}>
        {label}
        {count > 0 && ` · ${count}`}
      </summary>
      <div className="absolute z-20 mt-1 flex max-h-64 min-w-40 flex-col gap-0.5 overflow-y-auto rounded-chip border border-line bg-surface p-1.5 shadow-lg">
        {children}
      </div>
    </details>
  );
}

function Check({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-surface-2">
      <input type="checkbox" checked={on} onChange={onChange} />
      {label}
    </label>
  );
}

const toggle = <T,>(list: T[] | undefined, item: T): T[] => {
  const current = list ?? [];
  return current.includes(item) ? current.filter((x) => x !== item) : [...current, item];
};

type FilterProps = {
  filters: Filters;
  onChange: (next: Filters) => void;
  tags: TagInfo[];
  fields: FieldDef[];
  /** The board's milestones, by target date; Home's To do has none (milestones are per project). */
  milestones?: MilestoneRef[];
  /** Home (TT-066): one "Filters" button on a desktop too, opening the same controls in a popover. */
  compact?: boolean;
};

/** The desktop popover behind Home's one Filters button: it closes on Escape and on a click outside. */
function FilterPopover(props: FilterProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const active = countActive(props.filters);
  return (
    <div ref={box} className="relative">
      <Button variant={active ? "primary" : "outline"} size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={13} /> {active ? `Filters · ${active}` : "Filters"}
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label="Filters"
          className="absolute top-full right-0 z-30 mt-1.5 flex w-[min(34rem,calc(100vw-2rem))] animate-pop-in flex-wrap items-center gap-2 rounded-card border border-line bg-surface p-3 text-sm shadow-lg"
        >
          <FilterControls {...props} />
        </div>
      )}
    </div>
  );
}

/**
 * The board's and Home's filters: in a row on a desktop (Home: behind one button, `compact`); on a phone
 * behind one "Filters" button that opens a sheet with the same controls (TT-052). They live in the URL.
 */
export function FilterBar(props: FilterProps) {
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  if (!phone && props.compact) return <FilterPopover {...props} />;
  if (!phone)
    return (
      <div className="flex flex-wrap items-center gap-2 px-6 pb-3 text-sm">
        <FilterControls {...props} />
      </div>
    );
  const active = countActive(props.filters);
  return (
    <div className={props.compact ? "" : "px-3 pb-2"}>
      <Button variant={active ? "primary" : "outline"} size="sm" onClick={() => setOpen(true)}>
        <SlidersHorizontal size={13} /> {active ? `Filters · ${active}` : "Filters"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title="Filters">
        <div className="flex flex-wrap items-center gap-2 pt-6 text-sm">
          <FilterControls {...props} />
        </div>
      </Dialog>
    </div>
  );
}

function FilterControls({ filters, onChange, tags, fields, milestones }: FilterProps) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const setField = (key: string, value: string) =>
    set({ fields: { ...filters.fields, [key]: toggle(filters.fields?.[key], value) } });
  const active = countActive(filters);

  return (
    <>
      <label className="relative">
        <Search size={13} className="absolute top-1/2 left-2 -translate-y-1/2 text-ink-soft" />
        <span className="sr-only">Search tasks</span>
        <input
          value={filters.q ?? ""}
          onChange={(e) => set({ q: e.target.value || undefined })}
          placeholder="Search tasks"
          className="h-7 w-44 rounded-full border border-line bg-surface pr-3 pl-7 text-xs outline-none focus:border-accent"
        />
      </label>

      <div className="flex gap-1" role="group" aria-label="Priority">
        {PRIORITIES.map((p: Priority) => (
          <button
            key={p}
            aria-pressed={!!filters.priority?.includes(p)}
            onClick={() => set({ priority: toggle(filters.priority, p) })}
            className={chip(!!filters.priority?.includes(p))}
          >
            {p}
          </button>
        ))}
      </div>

      {tags.length > 0 && (
        <Menu label="Tags" count={filters.tags?.length ?? 0}>
          {tags.map((t) => (
            <Check key={t.name} label={t.name} on={!!filters.tags?.includes(t.name)} onChange={() => set({ tags: toggle(filters.tags, t.name) })} />
          ))}
        </Menu>
      )}

      <select
        aria-label="Created by"
        value={filters.source ?? ""}
        onChange={(e) => set({ source: (e.target.value || undefined) as Filters["source"] })}
        className={selectChip(!!filters.source)}
      >
        <option value="">Anyone</option>
        <option value="claude">Claude</option>
        <option value="me">Me</option>
      </select>
      <select
        aria-label="Due date"
        value={filters.due ?? ""}
        onChange={(e) => set({ due: (e.target.value || undefined) as Filters["due"] })}
        className={selectChip(!!filters.due)}
      >
        <option value="">Any due date</option>
        <option value="overdue">Overdue</option>
        <option value="week">Due this week</option>
        <option value="none">No due date</option>
      </select>
      <select
        aria-label="Assignee"
        value={filters.assignee ?? ""}
        onChange={(e) => set({ assignee: e.target.value || undefined })}
        className={selectChip(!!filters.assignee)}
      >
        <option value="">Anyone assigned</option>
        <option value="me">Assigned to me</option>
        <option value="none">Unassigned</option>
        {filters.assignee && !["me", "none"].includes(filters.assignee) && (
          <option value={filters.assignee}>Assigned to {filters.assignee}</option>
        )}
      </select>

      {milestones && (
        <select
          aria-label="Milestone"
          value={filters.milestone ?? ""}
          onChange={(e) => set({ milestone: e.target.value || undefined })}
          className={selectChip(!!filters.milestone)}
        >
          <option value="">Any milestone</option>
          <option value="none">No milestone</option>
          {milestones.map((m) => (
            <option key={m.id} value={String(m.id)}>
              {m.name}
            </option>
          ))}
          {filters.milestone && filters.milestone !== "none" && !milestones.some((m) => String(m.id) === filters.milestone) && (
            <option value={filters.milestone}>Milestone {filters.milestone}</option>
          )}
        </select>
      )}

      {fields
        .filter((f) => f.type === "select" || f.type === "checkbox")
        .map((f) => (
          <Menu key={f.key} label={f.label} count={filters.fields?.[f.key]?.length ?? 0}>
            {(f.type === "select" ? f.options.map((o) => o.value) : ["true", "false"]).map((v) => (
              <Check
                key={v}
                label={f.type === "checkbox" ? (v === "true" ? "Yes" : "No") : v}
                on={!!filters.fields?.[f.key]?.includes(v)}
                onChange={() => setField(f.key, v)}
              />
            ))}
          </Menu>
        ))}

      {active > 0 && (
        <Button variant="ghost" size="sm" onClick={() => onChange({})}>
          <X size={13} /> Clear {active} filter{active > 1 ? "s" : ""}
        </Button>
      )}
    </>
  );
}
