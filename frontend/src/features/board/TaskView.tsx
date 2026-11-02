import { Ban, Check, Lightbulb, Pencil, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { LINK_KINDS, sentenceCase } from "@/lib/links";
import { useTaskLinks } from "@/lib/queries";
import type { BoardView, Task, TaskRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MarkdownBlock } from "./MarkdownBlock";
import { PullRequestLink } from "./PullRequestLink";
import { TagChip } from "./TaskCard";

const PRIORITY_DOT: Record<Task["priority"], string> = {
  low: "bg-[var(--prio-low)]",
  medium: "bg-[var(--prio-medium)]",
  high: "bg-[var(--prio-high)]",
  urgent: "bg-[var(--prio-urgent)]",
};

const formatDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-sm font-bold">{title}</h3>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-1.5">{children}</dd>
    </div>
  );
}

/** The read-only face of a task: everything about it, nothing to accidentally change. */
export function TaskView({
  task,
  view,
  onEdit,
  onOpenTask,
}: {
  task: Task;
  view: BoardView;
  onEdit: () => void;
  onOpenTask: (other: TaskRef) => void;
}) {
  const { data: links = [] } = useTaskLinks(task.id);
  const column = view.columns.find((c) => c.id === task.column_id);
  const tagColors = Object.fromEntries(view.tags.map((t) => [t.name, t.color]));
  const filledFields = view.fields.filter((f) => task.fields[f.key] !== undefined);
  const overdue = task.due_date !== null && new Date(`${task.due_date}T23:59:59`) < new Date();
  const grouped = LINK_KINDS.map(({ kind, label }) => ({
    label,
    items: links.filter((l) => l.kind === kind),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <header className="mr-8 flex items-start gap-3">
        <h2 className="min-w-0 flex-1 text-xl font-bold break-words">{task.title}</h2>
        <Button variant="outline" size="sm" onClick={onEdit}>
          <Pencil size={13} /> Edit
        </Button>
      </header>

      {(task.source === "mcp" || task.idea_id || task.blocked) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {task.blocked && (
            <p className="flex items-center gap-1.5 font-semibold text-prio-urgent">
              <Ban size={13} /> Blocked by a task that is not done yet
            </p>
          )}
          {task.source === "mcp" && (
            <p className="flex items-center gap-1.5 text-claude">
              <Sparkles size={13} /> Created by Claude
            </p>
          )}
          {task.idea_id && (
            <Link to={`/p/${view.project.slug}/ideas?idea=${task.idea_id}`} className="flex items-center gap-1.5 text-ink-soft underline">
              <Lightbulb size={13} /> From an idea
            </Link>
          )}
        </div>
      )}

      <dl className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-4 gap-y-3">
        <Fact label="Where">
          {view.board.name}
          <span className="text-ink-soft">/</span>
          {column?.name ?? "?"}
          {column?.is_done && <Check size={13} className="text-ok" aria-label="Done" />}
        </Fact>
        <Fact label="Priority">
          <span className={cn("h-2 w-2 rounded-full", PRIORITY_DOT[task.priority])} />
          {sentenceCase(task.priority)}
        </Fact>
        {task.due_date && (
          <Fact label="Due">
            <span className={cn(overdue && "font-semibold text-prio-urgent")}>{formatDay(task.due_date)}</span>
          </Fact>
        )}
        {filledFields.map((def) => (
          <Fact key={def.key} label={def.label}>
            {def.type === "checkbox" ? (
              task.fields[def.key] ? "Yes" : "No"
            ) : def.type === "url" ? (
              <a href={String(task.fields[def.key])} target="_blank" rel="noreferrer noopener" className="truncate underline">
                {String(task.fields[def.key])}
              </a>
            ) : (
              <>
                {def.type === "select" && def.options.find((o) => o.value === task.fields[def.key])?.color && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: def.options.find((o) => o.value === task.fields[def.key])?.color ?? undefined }}
                  />
                )}
                {String(task.fields[def.key])}
              </>
            )}
          </Fact>
        ))}
        {task.tags.length > 0 && (
          <Fact label="Tags">
            {task.tags.map((t) => (
              <TagChip key={t} name={t} color={tagColors[t]} />
            ))}
          </Fact>
        )}
      </dl>

      <Section title="Description">
        <MarkdownBlock text={task.description} empty="No description yet." />
      </Section>

      <Section title="Output">
        <MarkdownBlock text={task.output} empty="No output yet. Edit the task to write down what the work produced." />
      </Section>

      <Section title="Pull requests">
        {task.pull_requests.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {task.pull_requests.map((url) => (
              <PullRequestLink key={url} url={url} />
            ))}
          </div>
        ) : (
          <p className="text-ink-soft">No pull requests linked.</p>
        )}
      </Section>

      <Section title="Linked tasks">
        {grouped.length === 0 ? (
          <p className="text-ink-soft">Not linked to any other task.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {grouped.map((g) => (
              <div key={g.label}>
                <p className="mb-1 text-xs text-ink-soft">{sentenceCase(g.label)}</p>
                <ul className="flex flex-col gap-1">
                  {g.items.map((l) => (
                    <li key={l.id}>
                      <button
                        onClick={() => onOpenTask(l.other)}
                        className="flex w-full items-baseline gap-2 rounded-chip border border-line px-2.5 py-1.5 text-left hover:bg-surface-2"
                      >
                        {l.other.is_done && <Check size={13} className="shrink-0 self-center text-ok" aria-label="Done" />}
                        <span className={cn("min-w-0 flex-1 truncate", l.other.is_done && "text-ink-soft line-through")}>
                          {l.other.title}
                        </span>
                        <span className="shrink-0 text-xs text-ink-soft">
                          {l.other.board_name} · {l.other.column_name}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
