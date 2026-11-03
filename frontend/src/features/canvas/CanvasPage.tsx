import { useQueryClient } from "@tanstack/react-query";
import { Maximize, Plus, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api";
import { useCanvas, useProjects } from "@/lib/queries";
import type { Canvas, Note, NotePatch } from "@/lib/types";
import { CanvasContext, type CanvasActions } from "./actions";
import { NoteCard } from "./NoteCard";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const STEP = 1.25;
const clamp = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
const round = (n: number) => Math.round(n * 100) / 100;

type View = { x: number; y: number; z: number };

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
  const viewport = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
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
      select: (id) => setSelected(id),
      edit: (id) => setEditing(id),
      isOwnMove: (kind, id) => own.current.has(`${kind}${id}`),
      justDragged: () => performance.now() - lastDrag.current < 80,
      moveStart: (e, kind, id) => live().moveStart(e, kind, id),
      resizeStart: (e, kind, id) => live().resizeStart(e, kind, id),
      saveNote: (id, patch) => live().saveNote(id, patch),
      askDelete: (note) => setDeleting(note),
    } as CanvasActions;
  }, []);
  const latest = useRef({
    moveStart: (_e: React.PointerEvent, _kind: "note" | "group", _id: number) => {},
    resizeStart: (_e: React.PointerEvent, _kind: "note" | "group", _id: number) => {},
    saveNote,
  });
  latest.current = {
    saveNote,
    moveStart: (e, _kind, id) => {
      const note = canvas?.notes.find((n) => n.id === id);
      if (!note) return;
      track(e, [element("note", id)], (dx, dy) =>
        saveNote(id, { x: round(note.x + dx), y: round(note.y + dy) }),
      );
    },
    resizeStart: (e, _kind, id) => {
      const note = canvas?.notes.find((n) => n.id === id);
      if (!note) return;
      e.stopPropagation();
      const el = element("note", id);
      const [sx, sy] = [e.clientX, e.clientY];
      const fit = (ev: PointerEvent) => {
        const z = viewRef.current.z;
        return {
          width: Math.round(Math.min(480, Math.max(120, note.width + (ev.clientX - sx) / z))),
          height: Math.round(Math.min(400, Math.max(80, note.height + (ev.clientY - sy) / z))),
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
        if (next.width !== note.width || next.height !== note.height) saveNote(id, next);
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
    </CanvasContext.Provider>
  );
}
