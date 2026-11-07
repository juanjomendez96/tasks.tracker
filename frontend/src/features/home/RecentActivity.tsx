import { useState } from "react";
import { Link } from "react-router-dom";
import { useMe } from "@/lib/auth";
import { recentTasks } from "@/lib/recent";
import type { HomeData } from "@/lib/types";
import { cn } from "@/lib/utils";
import { initials } from "../board/TaskCard";
import { ago, sentence } from "../projects/Notifications";
import { Block, blockAction } from "./Block";

const SHOWN = 5;
const taskUrl = (t: { id: number; project_slug: string; board_slug: string }) =>
  `/p/${t.project_slug}/b/${t.board_slug}?task=${t.id}`;

type Entry = {
  key: string;
  at: string;
  who: string | null;
  claude: boolean;
  text: string;
  task: { id: number; key: string; title: string; project_slug: string; board_slug: string } | null;
};

/** Changes by others on my tasks and mentions of me, as one timeline, newest first (TT-064 D12, D13;
 * TT-066: 5, then Show more), and below it the tasks I opened last in this browser (D14). */
export function RecentActivity({ data, className }: { data: HomeData | undefined; className?: string }) {
  const me = useMe()?.username ?? "";
  const opened = recentTasks(me); // this browser's ⌘K Recent list
  const [all, setAll] = useState(false);
  const entries: Entry[] = [
    ...(data?.changes ?? []).map((c) => ({
      key: `c${c.id}`,
      at: c.created_at,
      who: c.actor_name,
      claude: c.actor === "claude",
      text: `${c.actor === "claude" ? `Claude (${c.actor_name ?? "someone"})` : (c.actor_name ?? "Someone")}: ${c.summary}`,
      task: c.task,
    })),
    ...(data?.mentions ?? []).map((n) => ({
      key: `m${n.id}`,
      at: n.created_at,
      who: n.actor_username,
      claude: n.actor === "claude",
      text: sentence(n),
      task: n.task,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const shown = all ? entries : entries.slice(0, SHOWN);
  const more =
    entries.length > SHOWN ? (
      <button type="button" className={blockAction} onClick={() => setAll(!all)}>
        {all ? "Show fewer" : `Show ${entries.length - SHOWN} more`}
      </button>
    ) : null;

  return (
    <Block id="home-recent" title="Recent activity" actions={more} className={className}>
      {data && !entries.length && <p className="text-sm text-ink-soft">No changes by others to your tasks, and no mentions.</p>}
      {!!entries.length && (
        <ol aria-label="Changes and mentions" className="flex flex-col">
          {shown.map((e) => {
            const content = (
              <>
                <span
                  aria-hidden
                  className={cn(
                    "relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-bold",
                    e.claude ? "bg-claude-soft text-claude" : "bg-surface-2 text-ink",
                  )}
                >
                  {e.who ? initials(e.who) : "?"}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm leading-snug">
                    {e.text}
                    {!e.task && " in a task you can no longer see"}
                  </span>
                  <span className="truncate text-xs text-ink-soft">
                    {e.task && (
                      <>
                        <span className="font-mono">{e.task.key}</span> {e.task.title} ·{" "}
                      </>
                    )}
                    {ago(e.at)}
                  </span>
                </span>
              </>
            );
            const row = "-mx-2 flex gap-2.5 rounded-chip px-2 py-1.5";
            return (
              <li
                key={e.key}
                className="relative before:absolute before:top-0 before:bottom-0 before:left-[11px] before:w-px before:bg-line first:before:top-3 last:before:bottom-auto last:before:h-3"
              >
                {e.task ? (
                  <Link to={taskUrl(e.task)} className={cn(row, "hover:bg-surface-2/70")}>
                    {content}
                  </Link>
                ) : (
                  <span className={row}>{content}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <h3 className="pt-2 text-xs font-semibold text-ink-soft">Recently opened</h3>
      {opened.length ? (
        <ul aria-label="Recently opened" className="flex flex-col">
          {opened.map((t) => (
            <li key={t.id}>
              <Link to={taskUrl(t)} className="-mx-2 block truncate rounded-chip px-2 py-1 text-sm hover:bg-surface-2/70">
                <span className="font-mono text-xs text-ink-soft">{t.key}</span> {t.title}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-soft">Tasks you open show up here.</p>
      )}
    </Block>
  );
}
