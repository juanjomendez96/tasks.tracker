import { Command } from "cmdk";
import { Clock, Lightbulb, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useMatch, useNavigate } from "react-router-dom";
import { Dialog } from "@/components/ui/dialog";
import { useDebounced } from "@/lib/hooks";
import { useSearch } from "@/lib/queries";
import { recentTasks } from "@/lib/recent";
import type { Board, Me, Priority, Project, SearchTask } from "@/lib/types";
import { cn } from "@/lib/utils";
import { IdeaNumber } from "../ideas/IdeaParts";

/** At most this many rows per group (TT-046 D3). */
const CAP = 5;

const PRIORITY_DOT: Record<Priority, string> = {
  low: "bg-[var(--prio-low)]",
  medium: "bg-[var(--prio-medium)]",
  high: "bg-[var(--prio-high)]",
  urgent: "bg-[var(--prio-urgent)]",
};

const item =
  "cursor-pointer rounded-chip px-3 py-2 data-[selected=true]:bg-surface-2";

/** A place the palette can go to, matched on the client by its label. */
type Entry = { value: string; label: string; projectId?: number; to?: string; run?: () => void };

/** Every word typed appears in the label, ignoring case. */
const matchesAll = (label: string, words: string[]) => {
  const text = label.toLowerCase();
  return words.every((w) => text.includes(w));
};

/**
 * ⌘K / Ctrl+K: jump to a project, board or page, or find a task or idea (TT-046). Tasks and ideas
 * come from the server (`GET /api/search`), which decides what the person may see; boards, projects
 * and pages are matched here from what the app already loaded.
 */
export function CommandPalette({
  open,
  onOpenChange,
  projects,
  boards,
  me,
  onNewProject,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: Project[];
  boards: Board[];
  me: Me | null | undefined;
  onNewProject: () => void;
}) {
  const navigate = useNavigate();
  const currentSlug = useMatch("/p/:slug/*")?.params.slug;
  const current = projects.find((p) => p.slug === currentSlug);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!open) setQ("");
  }, [open]);
  const term = q.trim();
  const debounced = useDebounced(term, 150);
  const asks = (t: string) => t.length >= 2 || /^\d+$/.test(t); // D14
  const { data: found, isFetching } = useSearch(debounced, currentSlug, open && asks(debounced));
  const server = term && asks(term) && found ? found : { tasks: [], ideas: [] };
  const waiting = !!term && asks(term) && (term !== debounced || isFetching);
  const recent = useMemo(() => (open && me ? recentTasks(me.username) : []), [open, me]);

  const go = (path: string) => {
    onOpenChange(false);
    navigate(path);
  };

  // Places, in the order they are offered; the current project first.
  const { places, pages } = useMemo(() => {
    const ordered = [...projects].sort((a, b) => Number(b.id === current?.id) - Number(a.id === current?.id));
    const places: Entry[] = ordered.flatMap((p) => [
      { value: `project-${p.id}`, label: p.name, projectId: p.id, to: `/p/${p.slug}` },
      ...boards
        .filter((b) => b.project_id === p.id)
        .map((b) => ({ value: `board-${b.id}`, label: `${p.name} › ${b.name}`, projectId: p.id, to: `/p/${p.slug}/b/${b.slug}` })),
    ]);
    const admin = me?.app_role === "admin";
    const pages: Entry[] = [
      ...ordered.flatMap((p) => [
        { value: `ideas-${p.id}`, label: `${p.name} › Ideas`, to: `/p/${p.slug}/ideas` },
        { value: `canvas-${p.id}`, label: `${p.name} › Canvas`, to: `/p/${p.slug}/canvas` },
        // Analytics and Roadmap are for project admins only (TT-036).
        ...(p.my_role === "admin"
          ? [
              { value: `analytics-${p.id}`, label: `${p.name} › Analytics`, to: `/p/${p.slug}/analytics` },
              { value: `roadmap-${p.id}`, label: `${p.name} › Roadmap`, to: `/p/${p.slug}/roadmap` },
            ]
          : []),
        { value: `settings-${p.id}`, label: `${p.name} › Settings`, to: `/p/${p.slug}/settings` },
      ]),
      { value: "page-home", label: "Home", to: "/" },
      { value: "page-ideas", label: "All ideas", to: "/ideas" },
      { value: "page-sessions", label: "Claude sessions", to: "/sessions" },
      ...(admin ? [{ value: "page-users", label: "Administration", to: "/admin/users" }] : []),
      ...(admin || me?.app_role === "auditor"
        ? [{ value: "page-security", label: "Security events", to: "/admin/security-events" }]
        : []),
      ...(admin ? [{ value: "page-new-project", label: "New project…", run: onNewProject }] : []),
    ];
    return { places, pages };
  }, [projects, boards, current?.id, me, onNewProject]);

  const words = term.toLowerCase().split(/\s+/).filter(Boolean);
  const placeHits = term ? places.filter((e) => matchesAll(e.label, words)).slice(0, CAP) : [];
  const pageHits = term ? pages.filter((e) => matchesAll(e.label, words)).slice(0, CAP) : [];

  // Selection follows the first row whenever the rows change (results arrive after typing).
  const browse = projects.filter((p) => !p.personal); // the empty list, as the sidebar shows it
  const firstBoard = browse[0] && boards.find((b) => b.project_id === browse[0].id);
  const first = term
    ? (server.tasks[0] && `task-${server.tasks[0].id}`) ??
      (server.ideas[0] && `idea-${server.ideas[0].id}`) ??
      placeHits[0]?.value ??
      pageHits[0]?.value ??
      ""
    : recent[0]
      ? `recent-${recent[0].id}`
      : firstBoard
        ? `board-${firstBoard.id}`
        : browse[0]
          ? `ideas-${browse[0].id}`
          : "page-me";
  const [selected, setSelected] = useState("");
  useEffect(() => setSelected(first), [first]);

  const choose = (e: Entry) => {
    if (e.to) return go(e.to);
    onOpenChange(false);
    e.run?.();
  };
  const entryRow = (e: Entry) => (
    <Command.Item key={e.value} value={e.value} onSelect={() => choose(e)} className={item}>
      {e.label}
    </Command.Item>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Jump to">
      <Command
        label="Jump to"
        shouldFilter={false}
        value={selected}
        onValueChange={setSelected}
        className="flex flex-col gap-2"
      >
        <div className="relative mr-8">
          <Command.Input
            autoFocus
            value={q}
            onValueChange={setQ}
            placeholder="Search tasks, ideas, boards and pages"
            className="w-full rounded-chip border border-line bg-bg/40 px-3 py-2 pr-8 outline-none"
          />
          {waiting && (
            <Loader2
              size={14}
              aria-hidden
              className="absolute top-1/2 right-2.5 -translate-y-1/2 animate-spin text-ink-soft motion-reduce:animate-none"
            />
          )}
        </div>
        <Command.List className="relative max-h-[min(28rem,60vh)] overflow-y-auto [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-ink-soft [&_[cmdk-group-heading]]:uppercase">
          <Command.Empty className="p-3 text-ink-soft">{waiting ? "Searching…" : "No match."}</Command.Empty>
          {term ? (
            <>
              {server.tasks.length > 0 && (
                <Command.Group heading="Tasks">
                  {server.tasks.map((t) => (
                    <TaskRow
                      key={t.id}
                      task={t}
                      onSelect={() => go(`/p/${t.project_slug}/b/${t.board_slug}?task=${t.id}`)}
                    />
                  ))}
                </Command.Group>
              )}
              {server.ideas.length > 0 && (
                <Command.Group heading="Ideas">
                  {server.ideas.map((i) => (
                    <Command.Item
                      key={i.id}
                      value={`idea-${i.id}`}
                      onSelect={() => go(`/p/${i.project_slug}/ideas?idea=${i.id}`)}
                      className={item}
                    >
                      <span className="flex items-center gap-2">
                        <Lightbulb size={13} aria-hidden className="shrink-0 text-ink-soft" />
                        <span className="min-w-0 flex-1 truncate">{i.title}</span>
                        <IdeaNumber id={i.id} />
                      </span>
                      <span className="block truncate pl-5 text-xs text-ink-soft">
                        {i.project_name} · {i.status}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {placeHits.length > 0 && (
                <Command.Group heading="Boards and projects">{placeHits.map((e) => entryRow(e))}</Command.Group>
              )}
              {pageHits.length > 0 && <Command.Group heading="Pages">{pageHits.map((e) => entryRow(e))}</Command.Group>}
            </>
          ) : (
            <>
              {recent.length > 0 && (
                <Command.Group heading="Recent">
                  {recent.map((t) => (
                    <Command.Item
                      key={t.id}
                      value={`recent-${t.id}`}
                      onSelect={() => go(`/p/${t.project_slug}/b/${t.board_slug}?task=${t.id}`)}
                      className={cn(item, "flex items-center gap-2")}
                    >
                      <Clock size={13} aria-hidden className="shrink-0 text-ink-soft" />
                      <span className="font-mono text-xs text-ink-soft">{t.key}</span>
                      <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {browse.map((p) => (
                <Command.Group key={p.id} heading={p.name}>
                  {boards
                    .filter((b) => b.project_id === p.id)
                    .map((b) => entryRow({ value: `board-${b.id}`, label: b.name, to: `/p/${p.slug}/b/${b.slug}` }))}
                  {entryRow({ value: `ideas-${p.id}`, label: "Ideas", to: `/p/${p.slug}/ideas` })}
                  {entryRow({ value: `settings-${p.id}`, label: "Settings", to: `/p/${p.slug}/settings` })}
                </Command.Group>
              ))}
              <Command.Group heading="Everything">
                {pages.filter((e) => e.value.startsWith("page-")).map((e) => entryRow(e))}
              </Command.Group>
            </>
          )}
        </Command.List>
      </Command>
    </Dialog>
  );
}

function TaskRow({ task: t, onSelect }: { task: SearchTask; onSelect: () => void }) {
  return (
    <Command.Item value={`task-${t.id}`} onSelect={onSelect} className={item}>
      <span className="flex items-center gap-2">
        <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", PRIORITY_DOT[t.priority])} />
        <span className="sr-only">{t.priority} priority,</span>
        <span className="font-mono text-xs text-ink-soft">{t.key}</span>
        <span className={cn("min-w-0 flex-1 truncate", t.done && "text-ink-soft line-through")}>{t.title}</span>
        {t.blocked && (
          <span className="rounded-full bg-prio-urgent/15 px-1.5 text-[11px] font-semibold text-prio-urgent">
            Blocked
          </span>
        )}
        {t.done && (
          <span className="rounded-full bg-surface-2 px-1.5 text-[11px] font-semibold text-ink-soft">Done</span>
        )}
      </span>
      <span className="block truncate pl-4 text-xs text-ink-soft">
        {t.project_name} › {t.board_name} › {t.column_name}
      </span>
    </Command.Item>
  );
}
