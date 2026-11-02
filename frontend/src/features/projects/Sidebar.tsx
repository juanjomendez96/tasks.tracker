import { Command } from "cmdk";
import { ChevronRight, Lightbulb, Moon, Palette, Plus, Search, Sparkles, SquareKanban, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useMatch, useNavigate } from "react-router-dom";
import { Dialog } from "@/components/ui/dialog";
import { useAllBoards, useProjects } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { NewProjectDialog } from "./NewProjectDialog";

const row =
  "group relative flex items-center gap-2.5 rounded-chip px-2.5 py-1.5 text-ink-soft transition-colors hover:bg-surface hover:text-ink";
const rowActive = "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-line";
const link = ({ isActive }: { isActive: boolean }) => cn(row, isActive && rowActive);
const sub = ({ isActive }: { isActive: boolean }) =>
  cn(
    "relative block truncate rounded-chip py-1 pr-2 pl-3 text-[13px] text-ink-soft transition-colors hover:bg-surface hover:text-ink",
    isActive && "bg-surface font-semibold text-ink ring-1 ring-line",
  );

const Label = ({ children }: { children: string }) => (
  <p className="px-2.5 pb-1 text-[11px] font-bold tracking-wider text-ink-soft/80 uppercase">{children}</p>
);

export const PRESETS = [
  { id: "studio", label: "Soft studio" },
  { id: "night", label: "Night shift" },
  { id: "drafting", label: "Drafting table" },
] as const;

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage can be blocked; theme just won't persist
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function useTheme() {
  const [dark, setDark] = useState(() => stored("theme") === "dark");
  const [preset, setPreset] = useState(() => stored("preset") ?? "studio");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    store("theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    document.documentElement.dataset.preset = preset;
    store("preset", preset);
  }, [preset]);
  return { dark, toggleDark: () => setDark((d) => !d), preset, setPreset };
}

export function Sidebar() {
  const { data: projects = [] } = useProjects();
  const { data: boards = [] } = useAllBoards();
  const navigate = useNavigate();
  const { dark, toggleDark, preset, setPreset } = useTheme();
  const [palette, setPalette] = useState(false);
  const [creating, setCreating] = useState(false);
  const currentSlug = useMatch("/p/:slug/*")?.params.slug;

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
  const item = "cursor-pointer rounded-chip px-3 py-2 data-[selected=true]:bg-surface-2";

  return (
    <aside className="flex w-60 shrink-0 flex-col gap-5 overflow-y-auto border-r border-line bg-surface-2/60 p-3 max-md:w-48">
      <div className="flex items-center gap-2.5 px-1.5 pt-1">
        <span className="grid h-8 w-8 place-items-center rounded-chip bg-accent text-accent-ink shadow-sm">
          <SquareKanban size={17} />
        </span>
        <p className="font-[family-name:var(--font-display)] text-[17px] leading-none font-bold">Tasks Tracker</p>
      </div>

      <button
        onClick={() => setPalette(true)}
        className="flex items-center gap-2 rounded-chip border border-line bg-surface px-2.5 py-2 text-ink-soft shadow-[0_1px_0_var(--line)] transition-colors hover:border-ink-soft/40 hover:text-ink"
      >
        <Search size={14} /> <span>Jump to…</span>
        <kbd className="ml-auto rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold">⌘K</kbd>
      </button>

      <nav className="flex flex-col gap-0.5" aria-label="Projects">
        <div className="flex items-center justify-between pr-1">
          <Label>Projects</Label>
          <button
            aria-label="New project"
            onClick={() => setCreating(true)}
            className="-mt-1 rounded p-1 text-ink-soft hover:bg-surface hover:text-ink"
          >
            <Plus size={14} />
          </button>
        </div>
        {projects.map((p) => {
          const open = p.slug === currentSlug;
          const projectBoards = boards.filter((b) => b.project_id === p.id);
          return (
            <div key={p.id}>
              <NavLink to={`/p/${p.slug}`} end className={link} title={p.name}>
                <span
                  className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-[11px] font-bold text-white"
                  style={{ background: p.color }}
                >
                  {p.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <ChevronRight
                  size={13}
                  className={cn("shrink-0 text-ink-soft/70 transition-transform", open && "rotate-90")}
                />
              </NavLink>
              {open && projectBoards.length > 0 && (
                <div className="mt-0.5 mb-1 ml-[1.35rem] flex flex-col gap-0.5 border-l border-line pl-2">
                  {projectBoards.map((b) => (
                    <NavLink key={b.id} to={`/p/${p.slug}/b/${b.slug}`} className={sub}>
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
        <Label>Workspace</Label>
        <NavLink to="/ideas" className={link}>
          <Lightbulb size={15} /> All ideas
        </NavLink>
        <NavLink to="/sessions" className={link}>
          <Sparkles size={15} /> Claude sessions
        </NavLink>
      </nav>

      <div className="mt-auto flex items-center gap-1 rounded-chip border border-line bg-surface p-1">
        <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-chip px-2 text-ink-soft hover:text-ink">
          <Palette size={14} className="shrink-0" />
          <span className="sr-only">Colour theme</span>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="w-full min-w-0 cursor-pointer bg-transparent py-1.5 text-[13px] outline-none"
          >
            {PRESETS.map((pr) => (
              <option key={pr.id} value={pr.id}>
                {pr.label}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={toggleDark}
          aria-label={dark ? "Light mode" : "Dark mode"}
          title={dark ? "Light mode" : "Dark mode"}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-chip text-ink-soft hover:bg-surface-2 hover:text-ink"
        >
          {dark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>

      <Dialog open={palette} onOpenChange={setPalette} title="Jump to">
        <Command label="Jump to" className="flex flex-col gap-2">
          <Command.Input
            autoFocus
            placeholder="Project, board or page"
            className="mr-8 rounded-chip border border-line bg-bg/40 px-3 py-2 outline-none"
          />
          <Command.List className="max-h-72 overflow-y-auto">
            <Command.Empty className="p-3 text-ink-soft">No match.</Command.Empty>
            {projects.map((p) => (
              <Command.Group key={p.id} heading={p.name}>
                {boards
                  .filter((b) => b.project_id === p.id)
                  .map((b) => (
                    <Command.Item key={b.id} value={`${p.name} ${b.name}`} onSelect={() => go(`/p/${p.slug}/b/${b.slug}`)} className={item}>
                      {b.name}
                    </Command.Item>
                  ))}
                <Command.Item value={`${p.name} ideas`} onSelect={() => go(`/p/${p.slug}/ideas`)} className={item}>
                  Ideas
                </Command.Item>
                <Command.Item value={`${p.name} settings`} onSelect={() => go(`/p/${p.slug}/settings`)} className={item}>
                  Settings
                </Command.Item>
              </Command.Group>
            ))}
            <Command.Group heading="Everything">
              <Command.Item
                onSelect={() => {
                  setPalette(false);
                  setCreating(true);
                }}
                className={item}
              >
                New project…
              </Command.Item>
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
  );
}
