import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CommentThread } from "@/features/board/TaskComments";
import { api } from "@/lib/api";
import { useAllBoards, useInvalidating, useNoteComments } from "@/lib/queries";
import type { Note } from "@/lib/types";
import { NoteMarkdown } from "./NoteMarkdown";
import { colorOf } from "./palette";

const field = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

/** The first line that has something on it, cut to what an idea title may hold. */
const firstLine = (text: string) => (text.split("\n").find((l) => l.trim()) ?? "").trim().slice(0, 300);

/** "Make idea": the idea form, already filled in from the note. */
export function MakeIdeaDialog({ note, onClose }: { note: Note | null; onClose: () => void }) {
  return (
    <Dialog open={!!note} onOpenChange={(o) => !o && onClose()} title="Make idea" wide>
      {note && <MakeIdeaForm key={note.id} note={note} onClose={onClose} />}
    </Dialog>
  );
}

function MakeIdeaForm({ note, onClose }: { note: Note; onClose: () => void }) {
  const [title, setTitle] = useState(firstLine(note.text));
  const [problem, setProblem] = useState(note.text);
  const make = useInvalidating(
    () => api.noteToIdea(note.id, { title: title.trim(), problem }),
    ["canvas", "ideas", "activity"],
  );
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) make.mutate(undefined, { onSuccess: onClose });
      }}
    >
      <h2 className="mr-8 text-xl font-bold">Make idea</h2>
      <p className="text-ink-soft">The note stays on the canvas and links to the new idea.</p>
      <label className="flex flex-col gap-1 text-xs text-ink-soft">
        Title
        <input autoFocus value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-soft">
        Problem
        <textarea rows={5} value={problem} onChange={(e) => setProblem(e.target.value)} className={field} />
      </label>
      {make.error && <p className="text-prio-urgent">{make.error.message}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={make.isPending || !title.trim()}>
          Make idea
        </Button>
      </div>
    </form>
  );
}

/** "Make task": pick the board; the task lands in its first column. */
export function MakeTaskDialog({ note, onClose }: { note: Note | null; onClose: () => void }) {
  return (
    <Dialog open={!!note} onOpenChange={(o) => !o && onClose()} title="Make task">
      {note && <MakeTaskForm key={note.id} note={note} onClose={onClose} />}
    </Dialog>
  );
}

function MakeTaskForm({ note, onClose }: { note: Note; onClose: () => void }) {
  const { data: all = [] } = useAllBoards();
  const boards = all.filter((b) => b.project_id === note.project_id);
  const [picked, setPicked] = useState("");
  const board = picked || String(boards[0]?.id ?? "");
  const make = useInvalidating(() => api.noteToTask(note.id, { board: Number(board) }), ["canvas", "board", "activity"]);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (board) make.mutate(undefined, { onSuccess: onClose });
      }}
    >
      <h2 className="mr-8 text-xl font-bold">Make task</h2>
      <p className="text-ink-soft">
        The first line of the note becomes the title and the whole text the description. The note stays and links to
        the task.
      </p>
      <label className="flex flex-col gap-1 text-xs text-ink-soft">
        Board
        <select value={board} onChange={(e) => setPicked(e.target.value)} className={field}>
          {boards.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      {make.error && <p className="text-prio-urgent">{make.error.message}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={make.isPending || !board}>
          Make task
        </Button>
      </div>
    </form>
  );
}

/** The note in full, with its own comment thread. Reviewers and up may comment; editors delete. */
export function NoteThreadDialog({
  note,
  canComment,
  canWrite,
  onClose,
}: {
  note: Note | null;
  canComment: boolean;
  canWrite: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!note} onOpenChange={(o) => !o && onClose()} title="Note comments" wide>
      {note && <NoteThread note={note} canComment={canComment} canDelete={canWrite} />}
    </Dialog>
  );
}

function NoteThread({ note, canComment, canDelete }: { note: Note; canComment: boolean; canDelete: boolean }) {
  const { data: comments = [] } = useNoteComments(note.id);
  const keys = ["note-comments", "canvas", "activity"];
  const add = useInvalidating((body: string) => api.addNoteComment(note.id, body), keys);
  const remove = useInvalidating((id: number) => api.deleteComment(id), keys);
  return (
    <div className="flex flex-col gap-4">
      <h2 className="mr-8 text-xl font-bold">Note</h2>
      <div className={`rounded-chip border border-ink/10 p-3 ${colorOf(note.color).bg}`}>
        <NoteMarkdown text={note.text} />
      </div>
      <CommentThread
        comments={comments}
        onAdd={(body) => add.mutateAsync(body)}
        onDelete={(id) => remove.mutate(id)}
        canComment={canComment}
        canDelete={canDelete}
        pending={add.isPending}
        error={add.error ?? remove.error}
      />
    </div>
  );
}
