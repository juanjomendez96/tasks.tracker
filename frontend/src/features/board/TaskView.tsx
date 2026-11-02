import { ArrowUpRight, Ban, Check, ClipboardCheck, FileText, Lightbulb, Link2, Pencil, Sparkles, User } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { LINK_KINDS, sentenceCase } from "@/lib/links";
import { useTaskActivity, useTaskLinks } from "@/lib/queries";
import type { BoardView, Task, TaskRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MarkdownBlock } from "./MarkdownBlock";
import { PullRequestLink } from "./PullRequestLink";
import { TagChip } from "./TaskCard";
import { SideSection, TaskColumns } from "./TaskLayout";

const PRIORITY_DOT: Record<Task["priority"], string> = {
  low: "bg-[var(--prio-low)]",
  medium: "bg-[var(--prio-medium)]",
  high: "bg-[var(--prio-high)]",
  urgent: "bg-[var(--prio-urgent)]",
};

const formatDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-1.5 text-[13px] font-bold tracking-wide text-ink-soft uppercase">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3">
      <dt className="shrink-0 text-xs text-ink-soft">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 text-right">{children}</dd>
    </div>
  );
}

const formatMoment = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function History({ taskId }: { taskId: number }) {
  const { data: entries = [] } = useTaskActivity(taskId);
  if (entries.length === 0) return <p className="text-ink-soft">Nothing recorded yet.</p>;
  return (
    <ol className="flex max-h-64 flex-col gap-2.5 overflow-y-auto border-l border-line pl-3">
      {entries.map((e) => (
        <li key={e.id} className="relative text-xs">
          <span
            className={cn(
              "absolute top-1.5 -left-[1.1rem] h-1.5 w-1.5 rounded-full",
              e.actor === "claude" ? "bg-claude" : "bg-ink-soft",
            )}
          />
          <p className="leading-snug break-words text-ink">{e.summary}</p>
          <p className="text-ink-soft">
            {e.actor === "claude" ? "Claude" : "You"} · {formatMoment(e.created_at)}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** The read-only face of a task: the story on the left, the facts and history in a rail on the right. */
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
  const byClaude = task.source === "mcp";
  const grouped = LINK_KINDS.map(({ kind, label }) => ({
    label,
    items: links.filter((l) => l.kind === kind),
  })).filter((g) => g.items.length > 0);

  const main = (
    <>
      <header className="mr-8 flex flex-col gap-1.5">
        <p className="flex min-w-0 items-center gap-1.5 text-xs text-ink-soft">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: view.project.color }} />
          <span className="truncate">{view.project.name}</span>
          <span>›</span>
          <span className="truncate">{view.board.name}</span>
          <span>›</span>
          <span
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-px font-semibold text-ink"
            style={{ background: column?.color ? `color-mix(in srgb, ${column.color} 22%, transparent)` : "var(--surface-2)" }}
          >
            {column?.name ?? "?"}
            {column?.is_done && <Check size={11} className="text-ok" aria-label="Done" />}
          </span>
        </p>
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 font-[family-name:var(--font-display)] text-2xl leading-tight font-bold break-words">
            {task.title}
          </h2>
          <Button variant="outline" size="sm" onClick={onEdit} className="mt-1">
            <Pencil size={13} /> Edit
          </Button>
        </div>
      </header>

      {task.blocked && (
        <p className="flex items-center gap-2 rounded-chip bg-prio-urgent/10 px-3 py-2 text-[13px] font-semibold text-prio-urgent">
          <Ban size={14} /> Blocked by a task that is not done yet
        </p>
      )}

      <Section title="Description" icon={<FileText size={14} />}>
        <MarkdownBlock text={task.description} empty="No description yet." />
      </Section>

      <Section title="Output" icon={<ClipboardCheck size={14} />}>
        {task.output.trim() ? (
          <div className="rounded-card border border-line border-l-[3px] border-l-ok bg-surface-2/50 px-4 py-3">
            <MarkdownBlock text={task.output} empty="" />
          </div>
        ) : (
          <MarkdownBlock text="" empty="No output yet. Edit the task to write down what the work produced." />
        )}
      </Section>

      <Section title="Linked tasks" icon={<Link2 size={14} />}>
        {grouped.length === 0 ? (
          <MarkdownBlock text="" empty="Not linked to any other task." />
        ) : (
          <div className="flex flex-col gap-3">
            {grouped.map((g) => (
              <div key={g.label} className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold text-ink-soft">{sentenceCase(g.label)}</p>
                <ul className="flex flex-col gap-1.5">
                  {g.items.map((l) => (
                    <li key={l.id}>
                      <button
                        onClick={() => onOpenTask(l.other)}
                        className="group flex w-full items-center gap-2.5 rounded-chip border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-ink-soft/50 hover:bg-surface-2"
                      >
                        <span
                          className={cn(
                            "grid h-4 w-4 shrink-0 place-items-center rounded-full border",
                            l.other.is_done ? "border-ok bg-ok text-white" : "border-line",
                          )}
                        >
                          {l.other.is_done && <Check size={10} aria-label="Done" />}
                        </span>
                        <span className={cn("min-w-0 flex-1 truncate", l.other.is_done && "text-ink-soft line-through")}>
                          {l.other.title}
                        </span>
                        <span className="shrink-0 rounded-full bg-surface-2 px-2 py-px text-[11px] text-ink-soft">
                          {l.other.board_name} · {l.other.column_name}
                        </span>
                        <ArrowUpRight size={14} className="shrink-0 text-ink-soft opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );

  const side = (
    <>
      <SideSection title="Details">
        <dl className="flex flex-col gap-2">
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
      </SideSection>

      <SideSection title="Pull requests">
        {task.pull_requests.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {task.pull_requests.map((url) => (
              <PullRequestLink key={url} url={url} />
            ))}
          </div>
        ) : (
          <p className="text-ink-soft">No pull requests linked.</p>
        )}
      </SideSection>

      <SideSection title="Created">
        <dl className="flex flex-col gap-2">
          <Fact label="By">
            {byClaude ? (
              <span className="flex items-center gap-1 text-claude">
                <Sparkles size={13} /> Claude
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <User size={13} className="text-ink-soft" /> You
              </span>
            )}
          </Fact>
          <Fact label="On">{formatMoment(task.created_at)}</Fact>
          <Fact label="Updated">{formatMoment(task.updated_at)}</Fact>
          {task.idea_id && (
            <Fact label="From">
              <Link to={`/p/${view.project.slug}/ideas?idea=${task.idea_id}`} className="flex items-center gap-1 underline">
                <Lightbulb size={13} /> An idea
              </Link>
            </Fact>
          )}
        </dl>
      </SideSection>

      <SideSection title="History">
        <History taskId={task.id} />
      </SideSection>
    </>
  );

  return <TaskColumns main={main} side={side} />;
}
