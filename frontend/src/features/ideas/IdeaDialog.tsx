import { Archive, ArrowUpRight, FileText, Lightbulb, Link2, ListChecks, RotateCcw, Target, Trash2, User, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { removeDraftsWithPrefix } from "@/lib/drafts";
import { useFields, useIdea, useIdeaInventors, useInvalidating } from "@/lib/queries";
import type { Idea, IdeaStatus, Project } from "@/lib/types";
import { DraftCount } from "../board/DraftParts";
import { InlineAdd, InlineMarkdown, InlineText, PickBadge } from "../board/Inline";
import { InlineField } from "../board/InlineField";
import { SideSection, TaskBar, TaskColumns } from "../board/TaskLayout";
import { ORDER, STATUSES, displayStatus } from "./status";

const SCORES = [
  { value: "", label: "Not set" },
  ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} of 5` })),
];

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

const score = (value: number | null) => (value === null ? "Not set" : `${value} of 5`);

/**
 * Who came up with the idea (TT-047): any member of its project, or nobody. An inventor who has
 * since lost access stays, marked "no access".
 */
function InventorPicker({ idea, onChange }: { idea: Idea; onChange: (inventorId: number | null) => void }) {
  const { data: candidates = [] } = useIdeaInventors(idea.id);
  const options = [
    { value: "", label: "No inventor" },
    ...candidates.map((c) => ({ value: String(c.id), label: c.username })),
  ];
  if (idea.inventor_id !== null && !candidates.some((c) => c.id === idea.inventor_id))
    options.push({ value: String(idea.inventor_id), label: `${idea.inventor} (no access)` });
  return (
    <span className="inline-flex items-center gap-1.5">
      <PickBadge
        label="Inventor"
        value={String(idea.inventor_id ?? "")}
        options={options}
        onChange={(v) => onChange(v ? Number(v) : null)}
        color={idea.inventor ? "var(--accent)" : "var(--ink-soft)"}
        icon={<User size={12} />}
      >
        {idea.inventor ?? "No inventor"}
      </PickBadge>
      {idea.inventor && !idea.inventor_access && (
        <Badge tone="danger" title="This person can no longer see the project">
          no access
        </Badge>
      )}
    </span>
  );
}

function IdeaDetails({
  idea: initial,
  projects,
  onClose,
  onPromote,
}: {
  idea: Idea;
  projects: Project[];
  onClose: () => void;
  onPromote: (idea: Idea) => void;
}) {
  const detail = useIdea(initial.id).data;
  const idea = detail ?? initial;
  const project = projects.find((p) => p.id === idea.project_id);
  const defs = (useFields(idea.project_id).data ?? []).filter((f) => f.applies_to !== "tasks");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const username = useMe()?.username;
  const patch = useInvalidating((data: Parameters<typeof api.updateIdea>[1]) => api.updateIdea(idea.id, data), [
    "ideas",
    "idea",
  ]);
  const remove = useInvalidating(() => api.deleteIdea(idea.id), ["ideas", "idea"]);
  const day = new Date(idea.created_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

  const main = (
    <>
      <header className="flex flex-col gap-1.5">
        <p className="inline-flex w-fit items-center gap-1 px-1 text-xs font-semibold text-ink-soft">
          <Lightbulb size={13} /> Idea
        </p>
        <h2 className="font-[family-name:var(--font-display)] text-2xl leading-tight font-bold">
          <InlineText
            key={`title-${idea.id}`}
            label="Title"
            value={idea.title}
            draftKey={`idea:${idea.id}:title`}
            onSave={(title) => patch.mutateAsync({ title })}
          />
        </h2>
      </header>

      <Section title="Problem" icon={<FileText size={14} />}>
        <InlineMarkdown
          key={`problem-${idea.id}`}
          label="Problem"
          draftKey={`idea:${idea.id}:problem`}
          value={idea.problem}
          empty="Why does this matter? Click to describe the problem."
          onSave={(problem) => patch.mutateAsync({ problem })}
          images={{ kind: "idea", id: idea.id }}
        />
      </Section>

      <Section title="Expected outcome" icon={<Target size={14} />}>
        <InlineMarkdown
          key={`outcome-${idea.id}`}
          label="Expected outcome"
          draftKey={`idea:${idea.id}:outcome`}
          value={idea.outcome}
          empty="How will you know it worked? Click to describe the outcome."
          onSave={(outcome) => patch.mutateAsync({ outcome })}
          images={{ kind: "idea", id: idea.id }}
        />
      </Section>

      <Section title="Notes" icon={<FileText size={14} />}>
        <InlineMarkdown
          key={`body-${idea.id}`}
          label="Notes"
          draftKey={`idea:${idea.id}:body`}
          value={idea.body}
          empty="Anything else worth keeping. Click to write notes."
          onSave={(body) => patch.mutateAsync({ body })}
          images={{ kind: "idea", id: idea.id }}
        />
      </Section>

      {detail && detail.tasks.length > 0 && project && (
        <Section title="Tasks created from this idea" icon={<ListChecks size={14} />}>
          <ul className="flex flex-col gap-1.5">
            {detail.tasks.map((t) => (
              <li key={t.id}>
                <Link
                  to={`/p/${project.slug}/b/${t.board_slug}?task=${t.id}`}
                  onClick={onClose}
                  className="flex items-center gap-2 rounded-chip border border-line bg-surface px-3 py-1.5 hover:bg-surface-2"
                >
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  <span className="shrink-0 rounded-full bg-surface-2 px-2 py-px text-[11px] text-ink-soft">
                    {t.board_name} · {t.column_name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {patch.error && <p className="text-prio-urgent">{patch.error.message}</p>}
    </>
  );

  const side = (
    <>
      <SideSection title="Properties">
        <dl className="flex flex-col gap-2">
          <Fact label="Number">
            <CopyButton
              plain
              value={`#${idea.id}`}
              ariaLabel={`Idea number #${idea.id}. Click to copy`}
              iconSize={11}
              className="inline-flex w-fit items-center gap-1 rounded px-1 py-0.5 font-mono text-xs font-semibold text-ink-soft hover:bg-surface hover:text-ink"
            >
              #{idea.id}
            </CopyButton>
          </Fact>
          <Fact label="Status">
            <PickBadge
              label="Status"
              value={idea.status}
              options={ORDER.map((s) => ({ value: s, label: STATUSES[s].label }))}
              onChange={(status) => patch.mutate({ status: status as IdeaStatus })}
              color={`var(${STATUSES[displayStatus(idea)].token})`}
            >
              <span data-status={displayStatus(idea)}>{STATUSES[displayStatus(idea)].label}</span>
            </PickBadge>
          </Fact>
          <Fact label="Inventor">
            <InventorPicker idea={idea} onChange={(inventor_id) => patch.mutate({ inventor_id })} />
          </Fact>
          <Fact label="Impact">
            <PickBadge
              label="Impact"
              value={idea.impact === null ? "" : String(idea.impact)}
              options={SCORES}
              onChange={(v) => patch.mutate({ impact: v ? Number(v) : null })}
            >
              {score(idea.impact)}
            </PickBadge>
          </Fact>
          <Fact label="Effort">
            <PickBadge
              label="Effort"
              value={idea.effort === null ? "" : String(idea.effort)}
              options={SCORES}
              onChange={(v) => patch.mutate({ effort: v ? Number(v) : null })}
            >
              {score(idea.effort)}
            </PickBadge>
          </Fact>
        </dl>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {idea.tags.map((t) => (
            <span key={t} className="group/tag relative inline-flex">
              <Badge>{t}</Badge>
              <button
                type="button"
                aria-label={`Remove tag ${t}`}
                onClick={() => patch.mutate({ tags: idea.tags.filter((x) => x !== t) })}
                className="absolute -top-1.5 -right-1.5 hidden h-4 w-4 place-items-center rounded-full border border-line bg-surface text-ink-soft group-hover/tag:grid hover:text-ink"
              >
                <X size={10} />
              </button>
            </span>
          ))}
          <InlineAdd
            label="Tag"
            placeholder="New tag"
            onAdd={(tag) => !idea.tags.includes(tag) && patch.mutate({ tags: [...idea.tags, tag] })}
          />
        </div>
      </SideSection>

      {defs.length > 0 && (
        <SideSection title="Details">
          <dl className="flex flex-col gap-1.5">
            {defs.map((def) => (
              <Fact key={def.key} label={def.label}>
                <InlineField
                  def={def}
                  value={idea.fields[def.key]}
                  onSave={(next) => patch.mutate({ fields: { [def.key]: next } })}
                />
              </Fact>
            ))}
          </dl>
        </SideSection>
      )}

      <SideSection title="Links">
        <ul className="flex flex-col gap-1">
          {idea.links.map((url) => (
            <li key={url} className="flex items-center gap-1.5">
              <Link2 size={12} className="shrink-0 text-ink-soft" />
              <a href={url} target="_blank" rel="noreferrer noopener" className="min-w-0 flex-1 truncate underline">
                {url}
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove link ${url}`}
                onClick={() => patch.mutate({ links: idea.links.filter((l) => l !== url) })}
              >
                <X size={13} />
              </Button>
            </li>
          ))}
        </ul>
        <InlineAdd
          label="Link"
          placeholder="https://…"
          onAdd={(url) => !idea.links.includes(url) && patch.mutate({ links: [...idea.links, url] })}
        />
      </SideSection>

      <SideSection title="Created">
        <dl className="flex flex-col gap-2">
          <Fact label="Project">{project?.name ?? "?"}</Fact>
          <Fact label="On">{day}</Fact>
        </dl>
      </SideSection>
    </>
  );

  return (
    <>
      <TaskBar
        left={
          <>
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: project?.color }} />
            <span className="truncate">{project?.name}</span>
            <span>›</span>
            <span className="font-semibold text-ink">Ideas</span>
          </>
        }
        actions={
          <>
            <DraftCount prefix={`idea:${idea.id}:`} />
            {idea.status === "discarded" ? (
              <Button variant="outline" size="sm" aria-label="Restore idea" onClick={() => patch.mutate({ status: "new" })}>
                <RotateCcw size={13} /> Restore
              </Button>
            ) : (
              <Button variant="ghost" size="sm" aria-label="Discard idea" onClick={() => patch.mutate({ status: "discarded" })}>
                <Archive size={13} /> Discard
              </Button>
            )}
            {idea.status !== "discarded" && (
              <Button variant="primary" size="sm" onClick={() => onPromote(idea)}>
                <ArrowUpRight size={13} /> {idea.status === "promoted" ? "More tasks…" : "Make tasks…"}
              </Button>
            )}
            <Button variant="ghost" size="icon" aria-label="Delete idea" title="Delete idea" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} />
            </Button>
          </>
        }
      />
      <div className="p-6 max-md:p-4">
        <TaskColumns main={main} side={side} />
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete “${idea.title}”?`}
        confirmLabel="Delete idea"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              if (username) removeDraftsWithPrefix(username, `idea:${idea.id}:`); // REQ-TT-072-14
              onClose();
            },
          })
        }
      >
        <p>This deletes the idea. Tasks created from it stay. This cannot be undone.</p>
      </ConfirmDialog>
    </>
  );
}

/** An idea in a big dialog like a task's: click any part to change it, there is no edit mode. */
export function IdeaDialog({
  idea,
  projects,
  onClose,
  onPromote,
}: {
  idea: Idea | null;
  projects: Project[];
  onClose: () => void;
  onPromote: (idea: Idea) => void;
}) {
  return (
    <Dialog open={idea !== null} onOpenChange={(open) => !open && onClose()} title="Idea details" xl flush>
      {idea && <IdeaDetails key={idea.id} idea={idea} projects={projects} onClose={onClose} onPromote={onPromote} />}
    </Dialog>
  );
}
