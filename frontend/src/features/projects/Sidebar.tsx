import { Command } from "cmdk";
import {
  ChevronRight,
  Lightbulb,
  ListTodo,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ScrollText,
  Search,
  Sparkles,
  SquareKanban,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useMatch, useNavigate } from "react-router-dom";
import { Dialog } from "@/components/ui/dialog";
import { useMe } from "@/lib/auth";
import { useAllBoards, useProjects } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { NewProjectDialog } from "./NewProjectDialog";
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
  const { collapsed: folded, toggle, close } = useCollapsed();
  const [menuOpen, setMenuOpen] = useState(false);
  const { peek, stop, onMouseEnter, onMouseLeave } = usePeek(folded, menuOpen);
  // while peeking the open layout floats over the page; the rail keeps its place
  const collapsed = folded && !peek;
  const { data: all = [] } = useProjects();
  const projects = all.filter((p) => !p.personal); // "Personal" is its own entry (TT-041)
  const { data: boards = [] } = useAllBoards();
  const navigate = useNavigate();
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

  const go = (path: string) => {
    setPalette(false);
    navigate(path);
  };
  const item =
    "cursor-pointer rounded-chip px-3 py-2 data-[selected=true]:bg-surface-2";

  return (
    // On a phone the collapsed rail keeps its place and the open sidebar floats over the page.
    <div
      className={cn(
        "relative shrink-0 print:hidden",
        folded ? "w-14" : "w-60 max-md:w-14",
      )}
    >
      {!folded && (
        <div
          aria-hidden
          onClick={close}
          className="animate-fade-in fixed inset-0 z-30 bg-black/30 md:hidden"
        />
      )}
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
              : "w-full p-3 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-64 max-md:bg-surface-2 max-md:shadow-xl",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2.5 pt-1",
            collapsed ? "flex-col" : "px-1.5",
          )}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-chip bg-accent text-accent-ink shadow-sm">
            <SquareKanban size={17} />
          </span>
          {!collapsed && (
            <p className="min-w-0 flex-1 truncate font-[family-name:var(--font-display)] text-[17px] leading-none font-bold">
              Tasks Tracker
            </p>
          )}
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
        </div>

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
            { to: "/me", icon: <ListTodo size={15} />, label: "My work" },
            { to: "/me/personal", icon: <Lock size={15} />, label: "Personal" },
            { to: "/ideas", icon: <Lightbulb size={15} />, label: "All ideas" },
            {
              to: "/sessions",
              icon: <Sparkles size={15} />,
              label: "Claude sessions",
            },
            ...(me?.app_role === "admin"
              ? [{ to: "/admin/users", icon: <Users size={15} />, label: "Users" }]
              : []),
            ...(me?.app_role === "admin" || me?.app_role === "auditor"
              ? [{ to: "/admin/security-events", icon: <ScrollText size={15} />, label: "Security events" }]
              : []),
          ].map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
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

        {me && <UserMenu me={me} collapsed={collapsed} onOpenChange={setMenuOpen} />}

        <Dialog open={palette} onOpenChange={setPalette} title="Jump to">
          <Command label="Jump to" className="flex flex-col gap-2">
            <Command.Input
              autoFocus
              placeholder="Project, board or page"
              className="mr-8 rounded-chip border border-line bg-bg/40 px-3 py-2 outline-none"
            />
            <Command.List className="max-h-72 overflow-y-auto">
              <Command.Empty className="p-3 text-ink-soft">
                No match.
              </Command.Empty>
              {projects.map((p) => (
                <Command.Group key={p.id} heading={p.name}>
                  {boards
                    .filter((b) => b.project_id === p.id)
                    .map((b) => (
                      <Command.Item
                        key={b.id}
                        value={`${p.name} ${b.name}`}
                        onSelect={() => go(`/p/${p.slug}/b/${b.slug}`)}
                        className={item}
                      >
                        {b.name}
                      </Command.Item>
                    ))}
                  <Command.Item
                    value={`${p.name} ideas`}
                    onSelect={() => go(`/p/${p.slug}/ideas`)}
                    className={item}
                  >
                    Ideas
                  </Command.Item>
                  <Command.Item
                    value={`${p.name} settings`}
                    onSelect={() => go(`/p/${p.slug}/settings`)}
                    className={item}
                  >
                    Settings
                  </Command.Item>
                </Command.Group>
              ))}
              <Command.Group heading="Everything">
                {me?.app_role === "admin" && (
                  <Command.Item
                    onSelect={() => {
                      setPalette(false);
                      setCreating(true);
                    }}
                    className={item}
                  >
                    New project…
                  </Command.Item>
                )}
                <Command.Item onSelect={() => go("/ideas")} className={item}>
                  All ideas
                </Command.Item>
                <Command.Item onSelect={() => go("/sessions")} className={item}>
                  Claude sessions
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog>
        <NewProjectDialog open={creating} onClose={() => setCreating(false)} />
      </aside>
    </div>
  );
}
