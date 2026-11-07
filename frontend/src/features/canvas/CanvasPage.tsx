import { useQueryClient } from "@tanstack/react-query";
import { Maximize, Plus, SquareDashed, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api";
import { useCanvas, useProjects } from "@/lib/queries";
import { useDialogParam, useSetSearchParam } from "@/lib/searchParams";
import type { Canvas, Note, NoteGroup, NoteGroupPatch, NotePatch } from "@/lib/types";
import { CanvasContext, type CanvasActions } from "./actions";
import { GroupArea } from "./GroupArea";
import { NoteCard } from "./NoteCard";
import { MakeIdeaDialog, MakeTaskDialog, NoteThreadDialog } from "./NoteDialogs";
import { readPosition, writePosition, type View } from "./position";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const STEP = 1.25;
const clamp = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
const round = (n: number) => Math.round(n * 100) / 100;

/** The project's canvas: sticky notes on an area you pan and zoom. Everyone in the project sees it. */
export function CanvasPage() {
  const { slug = "" } = useParams();
  const qc = useQueryClient();
  const { data: projects } = useProjects();
  const project = projects?.find((p) => p.slug === slug);
  const role = project?.my_role;
  const canWrite = role === "admin" || role === "editor";
  const canComment = canWrite || role === "reviewer";
  const { data: canvas, error } = useCanvas(slug);
  const key = ["canvas", slug];

  const [view, setView] = useState<View>({ x: 40, y: 40, z: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  // Pan and zoom are kept per project in this browser (TT-057): read once the project is known, then saved.
  const placed = useRef<number | null>(null);
  useEffect(() => {
    if (!project) return;
    if (placed.current !== project.id) {
      placed.current = project.id;
      const saved = readPosition(project.id);
      if (saved) setView({ ...saved, z: clamp(saved.z) });
      return;
    }
    writePosition(project.id, view);
  }, [project, view]);
  const viewport = useRef<HTMLDivElement>(null);
  // The selected note and an open comment thread live in the URL (TT-057).
  const [params] = useSearchParams();
  const setParam = useSetSearchParam();
  const threadParam = useDialogParam("thread");
  const selected = Number(params.get("note")) || null;
  const setSelected = (id: number | null) => {
    if (id !== (Number(new URLSearchParams(window.location.search).get("note")) || null)) setParam("note", id ? String(id) : "");
  };
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<NoteGroup | null>(null);
  const thread = Number(params.get("thread")) || null;
  const [idea, setIdea] = useState<Note | null>(null);
  const [task, setTask] = useState<Note | null>(null);
  const own = useRef(new Set<string>());
  const lastDrag = useRef(0);

  // --- changes: shown at once, sent as a patch of what changed, undone by a reload if refused ---
  const edit = (fn: (c: Canvas) => Canvas) => qc.setQueryData<Canvas>(key, (c) => c && fn(c));
  const reload = () => qc.invalidateQueries({ queryKey: key });
  const markOwn = (kind: string, id: number) => {
    own.current.add(`${kind}${id}`);
    setTimeout(() => own.current.delete(`${kind}${id}`), 600);
  };
  const saveNote = (id: number, patch: NotePatch) => {
    if (patch.x !== undefined || patch.y !== undefined) markOwn("note", id);
    edit((c) => ({ ...c, notes: c.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
    api
      .patchNote(id, patch)
      .then((saved) => edit((c) => ({ ...c, notes: c.notes.map((n) => (n.id === id ? saved : n)) })))
      .catch(reload);
  };

  const createNote = (x: number, y: number) => {
    if (!project || !canWrite) return;
    api
      .createNote(project.id, { text: "New note", x: round(x), y: round(y) })
      .then((made) => {
        edit((c) => (c.notes.some((n) => n.id === made.id) ? c : { ...c, notes: [...c.notes, made] }));
        setSelected(made.id);
        setEditing(made.id);
      })
      .catch(reload);
  };
  const saveGroup = (id: number, patch: NoteGroupPatch) => {
    const moved = patch.x !== undefined || patch.y !== undefined;
    const group = canvas?.groups.find((g) => g.id === id);
    if (moved) {
      markOwn("group", id);
      canvas?.notes.filter((n) => n.group_id === id).forEach((n) => markOwn("note", n.id));
    }
    edit((c) => ({
      groups: c.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      // the server moves the notes of a group with it: show that at once too
      notes: c.notes.map((n) =>
        group && n.group_id === id
          ? { ...n, x: n.x + (patch.x ?? group.x) - group.x, y: n.y + (patch.y ?? group.y) - group.y }
          : n,
      ),
    }));
    api
      .patchGroup(id, patch)
      .then((saved) => edit((c) => ({ ...c, groups: c.groups.map((g) => (g.id === id ? saved : g)) })))
      .catch(reload);
  };
  const newGroupInView = () => {
    if (!project || !canWrite) return;
    const box = viewport.current!.getBoundingClientRect();
    const middle = toLayer(box.left + box.width / 2, box.top + box.height / 2);
    api
      .createGroup(project.id, { x: round(middle.x - 180), y: round(middle.y - 140) })
      .then((made) => edit((c) => (c.groups.some((g) => g.id === made.id) ? c : { ...c, groups: [...c.groups, made] })))
      .catch(reload);
  };
  /** The group a note sits in: the smallest one that holds the note's centre. */
  const groupAt = (x: number, y: number): number | null => {
    const holders = (canvas?.groups ?? []).filter(
      (g) => x >= g.x && x <= g.x + g.width && y >= g.y && y <= g.y + g.height,
    );
    holders.sort((a, b) => a.width * a.height - b.width * b.height);
    return holders[0]?.id ?? null;
  };
  const toLayer = (clientX: number, clientY: number) => {
    const box = viewport.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - box.left - v.x) / v.z, y: (clientY - box.top - v.y) / v.z };
  };
  const newNoteInView = () => {
    const box = viewport.current!.getBoundingClientRect();
    const middle = toLayer(box.left + box.width / 2, box.top + box.height / 2);
    createNote(middle.x - 100, middle.y - 70);
  };

  // --- dragging: the element follows the pointer with a transform; the drop sends one patch ---
  const track = (e: React.PointerEvent, targets: HTMLElement[], onDrop: (dx: number, dy: number) => void) => {
    if (e.button !== 0) return;
    const [sx, sy] = [e.clientX, e.clientY];
    let moved = false;
    const move = (ev: PointerEvent) => {
      const z = viewRef.current.z;
      const [dx, dy] = [(ev.clientX - sx) / z, (ev.clientY - sy) / z];
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      moved = true;
      targets.forEach((t) => {
        t.dataset.dragging = "";
        t.style.transform = `translate(${dx}px, ${dy}px)`;
      });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      targets.forEach((t) => delete t.dataset.dragging);
      if (!moved) return;
      lastDrag.current = performance.now();
      const z = viewRef.current.z;
      onDrop((ev.clientX - sx) / z, (ev.clientY - sy) / z);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const element = (kind: string, id: number) =>
    viewport.current!.querySelector<HTMLElement>(`[data-${kind}-id="${id}"]`)!;

  const actions: CanvasActions = useMemo(() => {
    const live = () => latest.current;
    return {
      select: (id) => latest.current.select(id),
      edit: (id) => setEditing(id),
      isOwnMove: (kind, id) => own.current.has(`${kind}${id}`),
      justDragged: () => performance.now() - lastDrag.current < 80,
      moveStart: (e, kind, id) => live().moveStart(e, kind, id),
      resizeStart: (e, kind, id) => live().resizeStart(e, kind, id),
      saveNote: (id, patch) => live().saveNote(id, patch),
      saveGroup: (id, patch) => live().saveGroup(id, patch),
      reload: () => live().reload(),
      askDelete: (note) => setDeleting(note),
      askDeleteGroup: (group) => setDeletingGroup(group),
      openThread: (id) => latest.current.openThread(id),
      makeIdea: (note) => setIdea(note),
      makeTask: (note) => setTask(note),
    };
  }, []);
  const latest = useRef<Pick<CanvasActions, "moveStart" | "resizeStart" | "saveNote" | "saveGroup" | "reload" | "select" | "openThread">>({
    moveStart: () => {},
    resizeStart: () => {},
    saveNote,
    saveGroup,
    reload,
    select: setSelected,
    openThread: () => {},
  });
  latest.current = {
    saveNote,
    saveGroup,
    reload,
    select: setSelected,
    openThread: (id) => threadParam.open(String(id)),
    moveStart: (e, kind, id) => {
      if (kind === "group") {
        const group = canvas?.groups.find((g) => g.id === id);
        if (!group) return;
        const members = [...viewport.current!.querySelectorAll<HTMLElement>(`[data-group-id="${id}"]`)];
        track(e, [element("group-box", id), ...members], (dx, dy) =>
          saveGroup(id, { x: round(group.x + dx), y: round(group.y + dy) }),
        );
        return;
      }
      const note = canvas?.notes.find((n) => n.id === id);
      if (!note) return;
      const el = element("note", id);
      track(e, [el], (dx, dy) => {
        const [x, y] = [round(note.x + dx), round(note.y + dy)];
        saveNote(id, { x, y, group_id: groupAt(x + note.width / 2, y + note.height / 2) });
      });
    },
    resizeStart: (e, kind, id) => {
      const item = kind === "group" ? canvas?.groups.find((g) => g.id === id) : canvas?.notes.find((n) => n.id === id);
      if (!item) return;
      e.stopPropagation();
      const limits = kind === "group" ? { w: [160, 2000], h: [120, 2000] } : { w: [120, 480], h: [80, 400] };
      const el = element(kind === "group" ? "group-box" : "note", id);
      const [sx, sy] = [e.clientX, e.clientY];
      const fit = (ev: PointerEvent) => {
        const z = viewRef.current.z;
        return {
          width: Math.round(Math.min(limits.w[1], Math.max(limits.w[0], item.width + (ev.clientX - sx) / z))),
          height: Math.round(Math.min(limits.h[1], Math.max(limits.h[0], item.height + (ev.clientY - sy) / z))),
        };
      };
      const move = (ev: PointerEvent) => {
        const next = fit(ev);
        el.style.width = `${next.width}px`;
        el.style.height = `${next.height}px`;
      };
      const up = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        lastDrag.current = performance.now();
        const next = fit(ev);
        if (next.width === item.width && next.height === item.height) return;
        if (kind === "group") saveGroup(id, next);
        else saveNote(id, next);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    },
  };

  // --- pan, zoom ---
  const zoomAround = (factor: number, px: number, py: number) =>
    setView((v) => {
      const z = clamp(v.z * factor);
      return { z, x: px - ((px - v.x) * z) / v.z, y: py - ((py - v.y) * z) / v.z };
    });
  const zoomButton = (factor: number) => {
    const box = viewport.current!.getBoundingClientRect();
    zoomAround(factor, box.width / 2, box.height / 2);
  };
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = el.getBoundingClientRect();
      zoomAround(Math.exp(-e.deltaY * 0.0015), e.clientX - box.left, e.clientY - box.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
  const fitAll = () => {
    const items = [...(canvas?.notes ?? []), ...(canvas?.groups ?? [])];
    if (!items.length) return setView({ x: 40, y: 40, z: 1 });
    const left = Math.min(...items.map((i) => i.x));
    const top = Math.min(...items.map((i) => i.y));
    const right = Math.max(...items.map((i) => i.x + i.width));
    const bottom = Math.max(...items.map((i) => i.y + i.height));
    const box = viewport.current!.getBoundingClientRect();
    const pad = 40;
    const z = clamp(Math.min(box.width / (right - left + 2 * pad), box.height / (bottom - top + 2 * pad)));
    setView({
      z,
      x: (box.width - (right - left) * z) / 2 - left * z,
      y: (box.height - (bottom - top) * z) / 2 - top * z,
    });
  };
  const onBackgroundDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target !== e.currentTarget && e.target !== layer.current)) return;
    setSelected(null);
    const [sx, sy] = [e.clientX, e.clientY];
    const from = viewRef.current;
    const move = (ev: PointerEvent) => setView({ ...from, x: from.x + ev.clientX - sx, y: from.y + ev.clientY - sy });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const layer = useRef<HTMLDivElement>(null);

  const remove = () => {
    if (!deleting) return;
    const id = deleting.id;
    setDeleting(null);
    edit((c) => ({ ...c, notes: c.notes.filter((n) => n.id !== id) }));
    api.deleteNote(id).catch(reload);
  };

  const context = useMemo(() => ({ actions, canWrite, canComment, slug }), [actions, canWrite, canComment, slug]);

  const removeGroup = () => {
    if (!deletingGroup) return;
    const id = deletingGroup.id;
    setDeletingGroup(null);
    // its notes stay where they are, without a group
    edit((c) => ({
      groups: c.groups.filter((g) => g.id !== id),
      notes: c.notes.map((n) => (n.group_id === id ? { ...n, group_id: null } : n)),
    }));
    api.deleteGroup(id).catch(reload);
  };

  // A note that is not on this canvas (deleted, another project's) is neither selected nor opened.
  const missing = (id: number | null) => id !== null && !!canvas && !canvas.notes.some((n) => n.id === id);
  const dropSelected = missing(selected);
  const dropThread = missing(thread);
  useEffect(() => {
    if (dropSelected) setParam("note", "");
    if (dropThread) threadParam.drop();
  }, [dropSelected, dropThread, setParam, threadParam]);

  if (error) return <p className="p-8 text-prio-urgent">Couldn't load the canvas: {String(error)}</p>;
  if (!canvas || !project) return <p className="p-8 text-ink-soft">Loading canvas…</p>;

  return (
    <CanvasContext.Provider value={context}>
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center gap-2 px-6 pb-2">
          {canWrite && (
            <Button size="sm" onClick={newNoteInView}>
              <Plus size={14} /> New note
            </Button>
          )}
          {canWrite && (
            <Button size="sm" variant="outline" onClick={newGroupInView}>
              <SquareDashed size={14} /> New group
            </Button>
          )}
          <div className="ml-auto flex items-center gap-1">
            <Button size="sm" variant="ghost" aria-label="Zoom out" onClick={() => zoomButton(1 / STEP)}>
              <ZoomOut size={15} />
            </Button>
            <span aria-label="Zoom level" className="w-12 text-center text-sm tabular-nums">
              {Math.round(view.z * 100)}%
            </span>
            <Button size="sm" variant="ghost" aria-label="Zoom in" onClick={() => zoomButton(STEP)}>
              <ZoomIn size={15} />
            </Button>
            <Button size="sm" variant="outline" aria-label="Fit all" onClick={fitAll}>
              <Maximize size={14} /> Fit all
            </Button>
          </div>
          <p className="basis-full text-xs text-ink-soft">
            Notes are shared with everyone in this project. Please do not put health data or other
            sensitive personal data in them.
          </p>
        </div>
        <div
          ref={viewport}
          role="region"
          aria-label="Canvas"
          className="relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden border-t border-line bg-surface-2"
          onPointerDown={onBackgroundDown}
          onDoubleClick={(e) => {
            if (e.target !== e.currentTarget && e.target !== layer.current) return;
            const at = toLayer(e.clientX, e.clientY);
            createNote(at.x, at.y);
          }}
        >
          <div
            ref={layer}
            data-testid="canvas-layer"
            className="absolute top-0 left-0 h-0 w-0 origin-top-left"
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
          >
            {canvas.groups.map((g) => (
              <GroupArea key={g.id} group={g} />
            ))}
            {canvas.notes.map((n) => (
              <NoteCard key={n.id} note={n} editing={editing === n.id} selected={selected === n.id} />
            ))}
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete note"
        confirmLabel="Delete note"
        onConfirm={remove}
      >
        <p>This removes the note and its comments. An idea or task made from it stays.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={!!deletingGroup}
        onClose={() => setDeletingGroup(null)}
        title="Delete group"
        confirmLabel="Delete group"
        onConfirm={removeGroup}
      >
        <p>The notes in this group stay on the canvas, without a group.</p>
      </ConfirmDialog>
      <MakeIdeaDialog note={idea} onClose={() => setIdea(null)} />
      <MakeTaskDialog note={task} onClose={() => setTask(null)} />
      <NoteThreadDialog
        note={canvas.notes.find((n) => n.id === thread) ?? null}
        canComment={canComment}
        canWrite={canWrite}
        onClose={threadParam.close}
      />
    </CanvasContext.Provider>
  );
}
