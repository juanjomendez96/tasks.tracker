import { BarChart3, GanttChart, Lightbulb, Plus, Settings, StickyNote } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { Link, Navigate, NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { readableInk } from "@/lib/color";
import { useAllBoards, useInvalidating, useProjects } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { usePreloadRoadmap } from "@/features/roadmap/RoadmapRoute";

const tab = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex items-center gap-1.5 rounded-chip px-3 py-1.5 whitespace-nowrap text-ink-soft hover:bg-surface-2 hover:text-ink",
    isActive && "bg-surface font-medium text-ink shadow-[0_1px_0_var(--line)]",
  );

/** Frame for everything under /p/:slug. Applies the project's accent and priority colours. */
export function ProjectLayout() {
  const { slug = "", board: current } = useParams();
  const navigate = useNavigate();
  const { data: projects } = useProjects();
  const { data: allBoards = [] } = useAllBoards();
  const [creating, setCreating] = useState(false);
  const project = projects?.find((p) => p.slug === slug);
  const boards = allBoards.filter((b) => b.project_id === project?.id);
  usePreloadRoadmap(project?.my_role === "admin");

  if (!projects) return <p className="p-8 text-ink-soft">Loading…</p>;
  if (!project)
    return (
      <div className="flex flex-col items-start gap-2 p-8">
        <p className="text-prio-urgent">There is no project called “{slug}”. It may have been deleted.</p>
        <Button asChild variant="outline">
          <Link to="/">Go to your projects</Link>
        </Button>
      </div>
    );

  const style = {
    "--accent": project.color,
    "--accent-ink": readableInk(project.color),
    ...Object.fromEntries(
      Object.entries(project.settings.priority_colors).map(([p, c]) => [`--prio-${p}`, c]),
    ),
  } as CSSProperties;

  return (
    <div className="flex h-full flex-col" style={style}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 pt-5 pb-2 print:hidden">
        <h1 className="text-2xl font-bold">{project.name}</h1>
        {(project.my_role === "reviewer" || project.my_role === "auditor") && (
          <span
            className="rounded-chip border border-line bg-surface-2 px-2 py-0.5 text-xs text-ink-soft"
            title="Your role in this project"
          >
            {project.my_role === "reviewer" ? "Reviewer: read and comment" : "Auditor: read only"}
          </span>
        )}
        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto" aria-label="Boards">
          {boards.map((b) => (
            <NavLink key={b.id} to={`/p/${slug}/b/${b.slug}`} className={tab}>
              {b.color && <span className="h-2 w-2 rounded-full" style={{ background: b.color }} />}
              {b.name}
            </NavLink>
          ))}
          {project.my_role === "admin" && (
            <button
              aria-label="New board"
              onClick={() => setCreating(true)}
              className="rounded-chip p-1.5 text-ink-soft hover:bg-surface-2"
            >
              <Plus size={15} />
            </button>
          )}
          <span className="mx-1 h-5 w-px bg-line" />
          <NavLink to={`/p/${slug}/ideas`} className={tab}>
            <Lightbulb size={14} /> Ideas
          </NavLink>
          {project.my_role && (
            <NavLink to={`/p/${slug}/canvas`} className={tab}>
              <StickyNote size={14} /> Canvas
            </NavLink>
          )}
          {project.my_role === "admin" && (
            <NavLink to={`/p/${slug}/roadmap`} className={tab}>
              <GanttChart size={14} /> Roadmap
            </NavLink>
          )}
          {/* Admins see every tab; other members the People tab with their own row (TT-024). */}
          {(project.my_role === "admin" || (project.my_role && project.settings.people_metrics !== false)) && (
            <NavLink to={`/p/${slug}/analytics`} className={tab}>
              <BarChart3 size={14} /> Analytics
            </NavLink>
          )}
        </nav>
        <NavLink
          to={`/p/${slug}/settings${current ? `?board=${current}` : ""}`}
          aria-label="Project settings"
          className="rounded-chip p-2 text-ink-soft hover:bg-surface-2"
        >
          <Settings size={16} />
        </NavLink>
      </header>
      <div className="min-h-0 flex-1">
        <Outlet />
      </div>
      <NewBoardDialog
        open={creating}
        onClose={() => setCreating(false)}
        projectId={project.id}
        boards={boards}
        onCreated={(boardSlug) => navigate(`/p/${slug}/b/${boardSlug}`)}
      />
    </div>
  );
}

/** /p/:slug → the project's first board. */
export function ProjectIndex() {
  const { slug = "" } = useParams();
  const { data: projects } = useProjects();
  const { data: allBoards } = useAllBoards();
  const project = projects?.find((p) => p.slug === slug);
  const first = allBoards?.find((b) => b.project_id === project?.id);
  return first ? <Navigate to={`/p/${slug}/b/${first.slug}`} replace /> : null;
}

function NewBoardDialog({
  open,
  onClose,
  projectId,
  boards,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  projectId: number;
  boards: { id: number; name: string }[];
  onCreated: (slug: string) => void;
}) {
  const [name, setName] = useState("");
  const [copyFrom, setCopyFrom] = useState("");
  const create = useInvalidating(
    (data: { name: string; copy_columns_from?: number }) => api.createBoard(projectId, data),
    ["boards"],
  );
  const submit = () => {
    if (!name.trim()) return;
    create.mutate(
      { name: name.trim(), copy_columns_from: copyFrom ? Number(copyFrom) : undefined },
      {
        onSuccess: (board) => {
          setName("");
          setCopyFrom("");
          onClose();
          onCreated(board.slug);
        },
      },
    );
  };
  const field = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="New board">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 className="text-xl font-bold">New board</h2>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Name
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={field} placeholder="Sprint, Bugs, Reading list…" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Columns
          <select value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} className={field}>
            <option value="">Start with Backlog, Todo, In Progress, Review, Done</option>
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                Copy the columns of “{b.name}”
              </option>
            ))}
          </select>
        </label>
        {create.error && <p className="text-prio-urgent">{String(create.error.message)}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={create.isPending || !name.trim()}>
            Create board
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
