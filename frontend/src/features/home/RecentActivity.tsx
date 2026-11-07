import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMe } from "@/lib/auth";
import { recentTasks } from "@/lib/recent";
import type { HomeData } from "@/lib/types";
import { ago, sentence } from "../projects/Notifications";
import { Block } from "./Block";

const taskUrl = (t: { id: number; project_slug: string; board_slug: string }) =>
  `/p/${t.project_slug}/b/${t.board_slug}?task=${t.id}`;
const row = "flex flex-col rounded-chip px-2 py-1.5 hover:bg-surface";

function Part({ title, empty, children }: { title: string; empty: string | null; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-[13px] font-bold tracking-wide text-ink-soft uppercase">{title}</h3>
      {empty ? (
        <p className="px-2 text-sm text-ink-soft">{empty}</p>
      ) : (
        <ul aria-label={title} className="flex flex-col">
          {children}
        </ul>
      )}
    </div>
  );
}

/** Changes on my tasks, mentions, and the tasks I opened last (TT-064, D12 to D14). */
export function RecentActivity({ data }: { data: HomeData | undefined }) {
  const me = useMe()?.username ?? "";
  const opened = recentTasks(me); // this browser's ⌘K Recent list
  return (
    <Block id="home-recent" title="Recent activity">
      <Part title="Changes" empty={data && !data.changes.length ? "No changes by others to your tasks." : null}>
        {data?.changes.map((c) => (
          <li key={c.id}>
            <Link to={taskUrl(c.task)} className={row}>
              <span className="text-sm">
                {c.actor === "claude" ? `Claude (${c.actor_name ?? "someone"})` : (c.actor_name ?? "Someone")}: {c.summary}
              </span>
              <span className="truncate text-xs text-ink-soft">
                <span className="font-mono">{c.task.key}</span> {c.task.title} · {ago(c.created_at)}
              </span>
            </Link>
          </li>
        ))}
      </Part>
      <Part title="Mentions" empty={data && !data.mentions.length ? "Nobody mentioned you lately." : null}>
        {data?.mentions.map((n) => (
          <li key={n.id}>
            {n.task ? (
              <Link to={taskUrl(n.task)} className={row}>
                <span className="text-sm">
                  {sentence(n)} in <span className="font-mono text-xs">{n.task.key}</span> {n.task.title}
                </span>
                <span className="text-xs text-ink-soft">{ago(n.created_at)}</span>
              </Link>
            ) : (
              <span className={row}>
                <span className="text-sm">{sentence(n)} in a task you can no longer see</span>
                <span className="text-xs text-ink-soft">{ago(n.created_at)}</span>
              </span>
            )}
          </li>
        ))}
      </Part>
      <Part title="Recently opened" empty={opened.length ? null : "Tasks you open show up here."}>
        {opened.map((t) => (
          <li key={t.id}>
            <Link to={taskUrl(t)} className={`${row} truncate text-sm`}>
              <span>
                <span className="font-mono text-xs text-ink-soft">{t.key}</span> {t.title}
              </span>
            </Link>
          </li>
        ))}
      </Part>
    </Block>
  );
}
