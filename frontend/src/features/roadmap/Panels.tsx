import { GripVertical, Lightbulb } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PromoteDialog } from "@/features/ideas/PromoteDialog";
import { sentenceCase } from "@/lib/links";
import type { Idea, Roadmap, RoadmapIdea, RoadmapUnscheduled } from "@/lib/types";
import { shortDate } from "./model";

/** The type a dragged unscheduled task carries: only the timeline accepts it. */
export const DRAG_TYPE = "application/x-roadmap-task";

function Panel({ title, hint, count, children }: { title: string; hint: string; count: number; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex min-h-0 flex-col rounded-card border border-line bg-surface p-3">
      <h3 className="flex items-baseline gap-2 text-[13px] font-bold tracking-wide text-ink-soft uppercase">
        {title}
        <span className="font-mono text-xs font-normal normal-case">{count}</span>
      </h3>
      <p className="mb-2 text-xs text-ink-soft">{hint}</p>
      <div className="min-h-0 overflow-y-auto">{children}</div>
    </section>
  );
}

function UnscheduledItem({ item, onOpen }: { item: RoadmapUnscheduled; onOpen: (item: RoadmapUnscheduled) => void }) {
  return (
    <li
      draggable
      data-task-id={item.task.id}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, String(item.task.id));
        e.dataTransfer.effectAllowed = "move";
      }}
      className="group flex cursor-grab items-center gap-1.5 rounded-chip px-1.5 py-1 hover:bg-surface-2 active:cursor-grabbing"
    >
      <GripVertical size={13} className="shrink-0 text-ink-soft opacity-60" />
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--prio-${item.priority})` }} title={sentenceCase(item.priority)} />
      <button type="button" onClick={() => onOpen(item)} className="min-w-0 flex-1 truncate text-left text-xs">
        <span className="mr-1.5 font-mono text-[11px] text-ink-soft">{item.task.key}</span>
        {item.task.title}
      </button>
      {item.start_date && <span className="shrink-0 text-[11px] text-ink-soft">from {shortDate(item.start_date)}</span>}
    </li>
  );
}

/** What has no date yet (drag it onto the timeline) and the ideas waiting behind the plan. */
export function Panels({
  roadmap,
  onOpen,
}: {
  roadmap: Roadmap;
  onOpen: (item: RoadmapUnscheduled) => void;
}) {
  const [promoting, setPromoting] = useState<Idea | null>(null);
  const make = (idea: RoadmapIdea) =>
    setPromoting({ ...idea, body: "", problem: "", outcome: "", links: [], created_at: "", task_count: 0, inventor_id: null, inventor: null, inventor_access: true, fields: {}, tasks: [], tasks_done: 0 });
  return (
    <div className="flex min-h-0 flex-col gap-3 lg:max-h-[min(68vh,60rem)]">
      <Panel title="Unscheduled" hint="Open tasks without a due date. Drag one onto the timeline to set it." count={roadmap.unscheduled.length}>
        {roadmap.unscheduled.length === 0 ? (
          <p className="text-xs text-ink-soft">Every open task has a due date.</p>
        ) : (
          <ul>
            {roadmap.unscheduled.map((item) => (
              <UnscheduledItem key={item.task.id} item={item} onOpen={onOpen} />
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Later" hint="Open ideas, best impact for least effort first." count={roadmap.later.length}>
        {roadmap.later.length === 0 ? (
          <p className="text-xs text-ink-soft">No open ideas.</p>
        ) : (
          <ul>
            {roadmap.later.map((idea) => (
              <li key={idea.id} className="flex items-center gap-1.5 rounded-chip px-1.5 py-1 hover:bg-surface-2">
                <Lightbulb size={13} className="shrink-0 text-ink-soft" />
                <span className="min-w-0 flex-1 truncate text-xs" title={idea.title}>
                  {idea.title}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-ink-soft" title="Impact and effort, 1 to 5">
                  {idea.impact ?? "–"}/{idea.effort ?? "–"}
                </span>
                <Button size="sm" variant="ghost" aria-label={`Make tasks from ${idea.title}`} onClick={() => make(idea)}>
                  Make tasks
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <PromoteDialog idea={promoting} onClose={() => setPromoting(null)} />
    </div>
  );
}
