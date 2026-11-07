import { Bell, CheckCheck, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api";
import { useInvalidating, useNotifications } from "@/lib/queries";
import type { AppNotification } from "@/lib/types";
import { cn } from "@/lib/utils";

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

/** "5 minutes ago", "yesterday"; under a minute, "just now". */
export function ago(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  for (const [unit, size] of STEPS)
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  return "just now";
}

export function sentence(n: AppNotification) {
  const who = n.actor === "claude" ? `Claude (${n.actor_username ?? "someone"})` : (n.actor_username ?? "Someone");
  return `${who} mentioned you`;
}

/**
 * The bell (TT-059): my unread count, and my notifications newest first. Opening one shows the task's
 * dialog on its board (`?task=`, TT-057: Close goes back here) and marks it read. In the sidebar's
 * footer next to the account menu (icon only in the rail), or in the phone's top bar (TT-054).
 */
export function NotificationBell({
  collapsed,
  onOpenChange,
  placement = "sidebar",
}: {
  collapsed: boolean;
  /** The sidebar pauses its peek while a menu of the footer is open (as for the account menu). */
  onOpenChange: (open: boolean) => void;
  placement?: "sidebar" | "top-bar";
}) {
  const topBar = placement === "top-bar";
  const { data } = useNotifications();
  const navigate = useNavigate();
  const read = useInvalidating(
    (which: { ids: number[] } | { all: true }) => api.markNotificationsRead(which),
    ["notifications"],
  );
  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];
  const label = unread ? `Notifications, ${unread} unread` : "Notifications";

  const open = (n: AppNotification) => {
    if (!n.read_at) read.mutate({ ids: [n.id] });
    if (n.task)
      navigate(`/p/${n.task.project_slug}/b/${n.task.board_slug}?task=${n.task.id}`, { state: { dialog: "task" } });
  };

  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        aria-label={label}
        title={label}
        className={cn(
          "relative grid shrink-0 place-items-center rounded-chip border border-line bg-surface text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink data-[state=open]:bg-surface-2",
          topBar ? "h-11 w-11" : "h-10 w-10",
        )}
      >
        <Bell size={16} />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] leading-none font-bold text-accent-ink"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={topBar ? "bottom" : collapsed ? "right" : "top"}
        align={topBar || collapsed ? "end" : "start"}
        sideOffset={collapsed && !topBar ? 12 : 6}
        className="w-80"
      >
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <p className="font-semibold">Notifications</p>
          {unread > 0 && <span className="text-[12px] text-ink-soft">{unread} unread</span>}
        </div>
        <DropdownMenuSeparator />
        {items.length === 0 && <p className="px-2.5 py-3 text-[13px] text-ink-soft">Nothing yet. When someone mentions you, it shows here.</p>}
        {items.map((n) => (
          <DropdownMenuItem key={n.id} onSelect={() => open(n)} className="items-start gap-2.5 py-2">
            <span
              aria-hidden
              className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-accent")}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center gap-1 text-[13px]">
                {n.actor === "claude" && <Sparkles size={12} className="shrink-0 text-ink-soft" />}
                <span className={cn("truncate", !n.read_at && "font-semibold")}>{sentence(n)}</span>
              </span>
              <span className="truncate text-[13px] text-ink-soft">
                {n.task ? (
                  <>
                    <span className="font-mono text-[12px]">{n.task.key}</span> {n.task.title}
                  </>
                ) : (
                  <em>a task you can no longer see</em>
                )}
              </span>
              <time dateTime={n.created_at} className="text-[11px] text-ink-soft">
                {ago(n.created_at)}
              </time>
            </span>
            {!n.read_at && <span className="sr-only">(unread)</span>}
          </DropdownMenuItem>
        ))}
        {unread > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => read.mutate({ all: true })}>
              <CheckCheck size={15} className="text-ink-soft" />
              Mark all as read
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
