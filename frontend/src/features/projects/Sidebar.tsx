import { Command } from "cmdk";
import { Lightbulb, Moon, Palette, Plus, Search, Sparkles, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Dialog } from "@/components/ui/dialog";
import { useAllBoards, useProjects } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { NewProjectDialog } from "./NewProjectDialog";

const link = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex items-center gap-2 rounded-chip px-2.5 py-1.5 text-ink-soft hover:bg-surface-2 hover:text-ink",
    isActive && "bg-surface font-medium text-ink",
  );
const sub = ({ isActive }: { isActive: boolean }) =>
  cn(
    "block truncate rounded-chip py-1 pr-2 pl-7 text-[13px] text-ink-soft hover:bg-surface-2 hover:text-ink",
    isActive && "bg-surface font-medium text-ink",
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
    <aside className="flex w-56 shrink-0 flex-col gap-4 overflow-y-auto border-r border-line p-3 max-md:w-44">
      <p className="px-2.5 pt-1 font-[family-name:var(--font-display)] text-lg font-bold">Tasks Tracker</p>
      <button
        onClick={() => setPalette(true)}
        className="flex items-center gap-2 rounded-chip border border-line px-2.5 py-1.5 text-ink-soft hover:bg-surface-2"
      >
        <Search size={14} /> Jump to…
        <kbd className="ml-auto text-xs">⌘K</kbd>
      </button>

      <nav className="flex flex-col gap-0.5" aria-label="Projects">
        <div className="flex items-center justify-between px-2.5 pb-1 text-xs text-ink-soft">
          Projects
          <button aria-label="New project" onClick={() => setCreating(true)} className="rounded p-0.5 hover:bg-surface-2">
            <Plus size={14} />
          </button>
        </div>
        {projects.map((p) => (
          <div key={p.id}>
            <NavLink to={`/p/${p.slug}`} end className={link}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
              <span className="truncate">{p.name}</span>
            </NavLink>
            {boards
              .filter((b) => b.project_id === p.id)
              .map((b) => (
                <NavLink key={b.id} to={`/p/${p.slug}/b/${b.slug}`} className={sub}>
                  {b.name}
                </NavLink>
              ))}
          </div>
        ))}
      </nav>

      <nav className="flex flex-col gap-0.5" aria-label="Sections">
        <NavLink to="/ideas" className={link}>
          <Lightbulb size={15} /> All ideas
        </NavLink>
        <NavLink to="/sessions" className={link}>
          <Sparkles size={15} /> Claude sessions
        </NavLink>
      </nav>

      <div className="mt-auto flex flex-col gap-1">
        <label className="flex items-center gap-2 rounded-chip px-2.5 py-1 text-ink-soft">
          <Palette size={15} />
          <span className="sr-only">Colour theme</span>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="w-full bg-transparent py-0.5 outline-none"
          >
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={toggleDark}
          className="flex items-center gap-2 rounded-chip px-2.5 py-1.5 text-ink-soft hover:bg-surface-2"
        >
          {dark ? <Sun size={15} /> : <Moon size={15} />} {dark ? "Light mode" : "Dark mode"}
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
