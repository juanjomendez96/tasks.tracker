import {
  ChevronRight,
  House,
  Lightbulb,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { AppLogo } from "@/components/ui/app-logo";
import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useMatch } from "react-router-dom";
import { useMe } from "@/lib/auth";
import { usePhone } from "@/lib/hooks";
import { useAllBoards, useProjects } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./CommandPalette";
import { NewProjectDialog } from "./NewProjectDialog";
import { NotificationBell } from "./Notifications";
import { UserMenu } from "./UserMenu";

const row =
  "group relative flex items-center gap-2.5 rounded-chip px-2.5 py-1.5 text-ink-soft transition-colors hover:bg-surface hover:text-ink";
const rowActive =
  "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-line";
const link = ({ isActive }: { isActive: boolean }) =>
  cn(row, isActive && rowActive);
const sub = ({ isActive }: { isActive: boolean }) =>
  cn(
    "relative block truncate rounded-chip py-1 pr-2 pl-3 text-[13px] text-ink-soft transition-colors hover:bg-surface hover:text-ink",
    isActive && "bg-surface font-semibold text-ink ring-1 ring-line",
  );

const Label = ({ children }: { children: string }) => (
  <p className="px-2.5 pb-1 text-[11px] font-bold tracking-wider text-ink-soft/80 uppercase">
    {children}
  </p>
);

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage can be blocked; the sidebar state just won't persist
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

const isPhone = () => window.matchMedia("(max-width: 767px)").matches;
const canHover = () => window.matchMedia("(hover: hover)").matches;

/** Collapsed to icons, or open. Remembered on wider screens; a phone always starts collapsed. */
function useCollapsed() {
  const [collapsed, setCollapsed] = useState(() =>
    isPhone() ? true : stored("sidebar") === "collapsed",
  );
  const { pathname } = useLocation();
  useEffect(() => {
    if (isPhone()) setCollapsed(true); // on a phone the open sidebar covers the page, so close it after navigating
  }, [pathname]);
  const toggle = () =>
    setCollapsed((c) => {
      if (!isPhone()) store("sidebar", c ? "open" : "collapsed");
      return !c;
    });
  return { collapsed, toggle, close: () => setCollapsed(true) };
}

/**
 * While collapsed on a pointer that can hover, resting on the rail for a moment opens it over the
 * page until the pointer leaves. Nothing is stored: the remembered choice stays collapsed.
 */
function usePeek(collapsed: boolean, paused: boolean) {
  const [peek, setPeek] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // The user menu is rendered in a portal but is the aside's child for React's mouse events, so
  // hovering it would start a peek and move the menu: an open menu keeps the layout as it is.
  useEffect(() => {
    if (paused) window.clearTimeout(timer.current);
  }, [paused]);
  const stop = () => {
    window.clearTimeout(timer.current);
    setPeek(false);
  };
  return {
    peek: collapsed && peek,
    stop,
    onMouseEnter: () => {
      if (!collapsed || paused || !canHover() || isPhone()) return;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setPeek(true), 150);
    },
    onMouseLeave: stop,
  };
}

export function Sidebar() {
  const phone = usePhone();
  const { collapsed: folded, toggle, close } = useCollapsed();
  const [menuOpen, setMenuOpen] = useState(false);
  const { peek, stop, onMouseEnter, onMouseLeave } = usePeek(folded, menuOpen);
  // while peeking the open layout floats over the page; the rail keeps its place
  const collapsed = folded && !peek;
  const { data: all = [] } = useProjects();
  const projects = all.filter((p) => !p.personal); // "Personal" is its own entry (TT-041)
  const { data: boards = [] } = useAllBoards();
  const me = useMe();
  const [palette, setPalette] = useState(false);
  const [creating, setCreating] = useState(false);
  const currentSlug = useMatch("/p/:slug/*")?.params.slug;
  const onPersonal = !!currentSlug && all.some((p) => p.personal && p.slug === currentSlug);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openNewProject = useCallback(() => setCreating(true), []);

  const backdrop = !folded && (
    <div
      aria-hidden
      onClick={close}
      className="animate-fade-in fixed inset-0 z-30 bg-black/30 md:hidden"
    />
  );
  const dialogs = (
    <>
      <CommandPalette
        open={palette}
        onOpenChange={setPalette}
        projects={all}
        boards={boards}
        me={me}
        onNewProject={openNewProject}
      />
      <NewProjectDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );

  const aside = (
      <aside
        aria-label="Sidebar"
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        className={cn(
          "flex h-full print:hidden flex-col gap-5 overflow-y-auto border-r border-line bg-surface-2/60",
          collapsed
            ? "w-14 items-center px-2 py-3"
            : peek
              ? "absolute inset-y-0 left-0 z-40 w-60 bg-surface-2 p-3 shadow-xl"
              : // on a phone it opens from the top bar's menu, over the page, clear of the safe areas
                "w-full p-3 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-64 max-md:bg-surface-2 max-md:shadow-xl max-md:pt-[max(0.75rem,env(safe-area-inset-top))] max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-md:pl-[max(0.75rem,env(safe-area-inset-left))]",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2.5 pt-1",
            collapsed ? "flex-col" : "px-1.5",
          )}
        >
          <AppLogo size={32} className="shrink-0 drop-shadow-sm" />
          {!collapsed && (
            <p className="min-w-0 flex-1 truncate font-[family-name:var(--font-display)] text-[17px] leading-none font-bold">
              Tasks Tracker
            </p>
          )}
          {phone ? (
            <button
              onClick={close}
              aria-label="Close menu"
              title="Close menu"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-chip text-ink-soft hover:bg-surface hover:text-ink"
            >
              <X size={18} />
            </button>
          ) : (
            <button
              onClick={() => {
                stop();
                toggle();
              }}
              aria-label={folded ? "Expand sidebar" : "Collapse sidebar"}
              title={folded ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!folded}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-chip text-ink-soft hover:bg-surface hover:text-ink"
            >
              {folded ? (
                <PanelLeftOpen size={16} />
              ) : (
                <PanelLeftClose size={16} />
              )}
            </button>
          )}
        </div>

        {/* on a phone Jump to… and the account menu are in the top bar (TT-054) */}
        {!phone && (
          <button
            onClick={() => setPalette(true)}
            aria-label="Jump to…"
            title="Jump to… (⌘K)"
            className={cn(
              "flex items-center gap-2 rounded-chip border border-line bg-surface text-ink-soft shadow-[0_1px_0_var(--line)] transition-colors hover:border-ink-soft/40 hover:text-ink",
              collapsed ? "h-9 w-9 justify-center" : "px-2.5 py-2",
            )}
          >
            <Search size={14} />
            {!collapsed && (
              <>
                <span>Jump to…</span>
                <kbd className="ml-auto rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold">
                  ⌘K
                </kbd>
              </>
            )}
          </button>
        )}

        <nav className="flex flex-col gap-0.5" aria-label="Projects">
          <div
            className={cn(
              "flex items-center pr-1",
              collapsed ? "justify-center pr-0" : "justify-between",
            )}
          >
            {!collapsed && <Label>Projects</Label>}
            {me?.app_role === "admin" && (
              <button
                aria-label="New project"
                onClick={() => setCreating(true)}
                className="-mt-1 rounded p-1 text-ink-soft hover:bg-surface hover:text-ink"
              >
                <Plus size={14} />
              </button>
            )}
          </div>
          {projects.map((p) => {
            const open = p.slug === currentSlug;
            const projectBoards = boards.filter((b) => b.project_id === p.id);
            return (
              <div key={p.id}>
                <NavLink
                  to={`/p/${p.slug}`}
                  end
                  className={(s) =>
                    cn(link(s), collapsed && "justify-center px-1.5")
                  }
                  title={p.name}
                  aria-label={p.name}
                >
                  <span
                    className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-[11px] font-bold text-white"
                    style={{ background: p.color }}
                  >
                    {p.name.trim().charAt(0).toUpperCase()}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1 truncate">{p.name}</span>
                      <ChevronRight
                        size={13}
                        className={cn(
                          "shrink-0 text-ink-soft/70 transition-transform",
                          open && "rotate-90",
                        )}
                      />
                    </>
                  )}
                </NavLink>
                {!collapsed && open && projectBoards.length > 0 && (
                  <div className="mt-0.5 mb-1 ml-[1.35rem] flex flex-col gap-0.5 border-l border-line pl-2">
                    {projectBoards.map((b) => (
                      <NavLink
                        key={b.id}
                        to={`/p/${p.slug}/b/${b.slug}`}
                        className={sub}
                      >
                        {b.name}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <nav className="flex flex-col gap-0.5" aria-label="Sections">
          {!collapsed && <Label>Workspace</Label>}
          {[
            { to: "/", icon: <House size={15} />, label: "Home" }, // Home replaced My work (TT-064)
            { to: "/me/personal", icon: <Lock size={15} />, label: "Personal" },
            { to: "/ideas", icon: <Lightbulb size={15} />, label: "All ideas" },
            {
              to: "/sessions",
              icon: <Sparkles size={15} />,
              label: "Claude sessions",
            },
            // Users and Security events live in the account menu (TT-048)
          ].map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end // Home is "/": active only there
              aria-label={l.label}
              title={l.label}
              className={(s) =>
                cn(
                  link({ isActive: s.isActive || (l.to === "/me/personal" && onPersonal) }),
                  collapsed && "justify-center px-1.5",
                )
              }
            >
              {l.icon}
              {!collapsed && l.label}
            </NavLink>
          ))}
        </nav>

        {me && !phone && (
          // the footer: the account menu and the bell (TT-059), stacked in the rail
          <div className={cn("mt-auto flex gap-1.5", collapsed ? "flex-col items-center" : "items-center")}>
            <UserMenu me={me} collapsed={collapsed} onOpenChange={setMenuOpen} />
            <NotificationBell collapsed={collapsed} onOpenChange={setMenuOpen} />
          </div>
        )}
      </aside>
  );

  // A phone has no rail (TT-054): a top bar with the menu, Jump to… and the account menu; the menu
  // opens the sidebar over the page, and navigating closes it again (useCollapsed).
  if (phone)
    return (
      <div className="shrink-0 print:hidden">
        <header
          aria-label="Top bar"
          className="flex items-center gap-1.5 border-b border-line bg-surface-2/60 px-1.5 py-1"
        >
          <button
            onClick={toggle}
            aria-label="Open menu"
            aria-expanded={!folded}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-chip text-ink-soft hover:bg-surface hover:text-ink"
          >
            <Menu size={20} />
          </button>
          <button
            onClick={() => setPalette(true)}
            aria-label="Jump to…"
            className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-chip border border-line bg-surface px-3 text-ink-soft shadow-[0_1px_0_var(--line)]"
          >
            <Search size={15} />
            <span className="truncate">Jump to…</span>
          </button>
          <NotificationBell collapsed placement="top-bar" onOpenChange={setMenuOpen} />
          {me && <UserMenu me={me} collapsed placement="top-bar" onOpenChange={setMenuOpen} />}
        </header>
        {backdrop}
        {!folded && aside}
        {dialogs}
      </div>
    );

  return (
    <div
      className={cn(
        "relative shrink-0 print:hidden",
        folded ? "w-14" : "w-60",
      )}
    >
      {aside}
      {dialogs}
    </div>
  );
}
