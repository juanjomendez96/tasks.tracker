import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { LINK_KINDS, isWebUrl, sentenceCase } from "@/lib/links";
import { useInvalidating, useTaskLinks, useTaskRefs } from "@/lib/queries";
import type { LinkKind, Task, TaskRef } from "@/lib/types";
import { PullRequestLink } from "./PullRequestLink";

const input = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

/** Links to other tasks. Each add and remove is saved at once, since a link is its own record. */
export function TaskLinksEditor({ task, onOpen }: { task: Task; onOpen?: (other: TaskRef) => void }) {
  const { data: links = [] } = useTaskLinks(task.id);
  const [kind, setKind] = useState<LinkKind>("relates_to");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const { data: matches = [] } = useTaskRefs(task.project_id, useDebounced(query), task.id);
  const add = useInvalidating(
    (otherId: number) => api.addLink(task.id, { other_id: otherId, kind }),
    ["links", "board"],
  );
  const remove = useInvalidating((linkId: number) => api.removeLink(linkId), ["links", "board"]);
  const linked = new Set(links.map((l) => `${l.other.id}:${l.kind}`));

  return (
    <div className="flex flex-col gap-2">
      {links.length === 0 && <p className="text-ink-soft">Not linked to any other task.</p>}
      <ul className="flex flex-col gap-1">
        {links.map((l) => (
          <li key={l.id} className="flex items-center gap-2 rounded-chip border border-line bg-surface px-3 py-1.5">
            <span className="shrink-0 rounded-full bg-surface-2 px-2 py-px text-[11px] font-semibold text-ink-soft">
              {sentenceCase(l.label)}
            </span>
            <button
              type="button"
              onClick={() => onOpen?.(l.other)}
              className="flex min-w-0 flex-1 items-baseline gap-2 text-left hover:underline"
            >
              <span className="shrink-0 font-mono text-[11px] text-ink-soft">{l.other.key}</span>
              <span className={l.other.is_done ? "truncate text-ink-soft line-through" : "truncate"}>
                {l.other.title}
              </span>
            </button>
            <span className="shrink-0 rounded-full bg-surface-2 px-2 py-px text-[11px] text-ink-soft">
              {l.other.board_name} · {l.other.column_name}
            </span>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove link to ${l.other.title}`} onClick={() => remove.mutate(l.id)}>
              <X size={13} />
            </Button>
          </li>
        ))}
      </ul>

      {!adding && (
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(true)}>
            <Plus size={13} /> Add link
          </Button>
        </div>
      )}
      {adding && (
      <div className="flex flex-wrap items-start gap-2">
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          This task
          <select value={kind} onChange={(e) => setKind(e.target.value as LinkKind)} className={input}>
            {LINK_KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <div className="relative flex min-w-48 flex-1 flex-col gap-1 text-xs text-ink-soft">
          <label htmlFor="link-search">…this task (search by title)</label>
          <input
            id="link-search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            placeholder="Start typing a task title"
            autoComplete="off"
            className={input}
          />
          {open && (
            <ul className="absolute top-full z-20 mt-1 flex max-h-56 w-full flex-col overflow-y-auto rounded-chip border border-line bg-surface p-1 text-sm text-ink shadow-lg">
              {matches.length === 0 && <li className="px-2 py-1.5 text-ink-soft">No other tasks match.</li>}
              {matches.map((m) => {
                const already = linked.has(`${m.id}:${kind}`);
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      disabled={already}
                      onMouseDown={(e) => e.preventDefault() /* keep focus so the click lands */}
                      onClick={() =>
                        add.mutate(m.id, {
                          onSuccess: () => {
                            setQuery("");
                            setOpen(false);
                            setAdding(false);
                          },
                        })
                      }
                      className="flex w-full items-baseline gap-2 rounded px-2 py-1.5 text-left hover:bg-surface-2 disabled:opacity-50"
                    >
                      <span className="shrink-0 font-mono text-[11px] text-ink-soft">{m.key}</span>
                      <span className="min-w-0 flex-1 truncate">{m.title}</span>
                      <span className="shrink-0 text-xs text-ink-soft">
                        {m.board_name} · {m.column_name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
      )}
      {(add.error || remove.error) && <p className="text-prio-urgent">{String((add.error ?? remove.error)?.message)}</p>}
    </div>
  );
}

/** Pull request links, edited together with the rest of the task form. */
export function PullRequestsEditor({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const add = () => {
    const url = draft.trim();
    if (!url) return;
    if (!isWebUrl(url)) return setError("Paste the full link, starting with http:// or https://");
    if (!value.includes(url)) onChange([...value, url]);
    setDraft("");
    setError("");
  };
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((url) => (
            <li key={url} className="flex items-center gap-0.5">
              <PullRequestLink url={url} />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${url}`} onClick={() => onChange(value.filter((u) => u !== url))}>
                <X size={12} />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="https://github.com/owner/repo/pull/12"
          aria-label="Pull request link"
          className={input}
        />
        <Button type="button" variant="outline" disabled={!draft.trim()} onClick={add}>
          <Plus size={13} /> Add
        </Button>
      </div>
      {error && <p className="text-prio-urgent">{error}</p>}
    </div>
  );
}
