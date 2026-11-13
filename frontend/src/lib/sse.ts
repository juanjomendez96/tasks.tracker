import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

// Server event family → query keys to refetch.
const AFFECTS: Record<string, string[]> = {
  task: ["board", "idea", "ideas", "sessions", "session", "task-sessions", "links", "taskrefs", "activity", "subtasks", "parent", "roadmap", "tags", "my-work", "home"],
  link: ["board", "links", "activity", "roadmap", "my-work", "home"],
  milestone: ["milestones", "board", "activity", "roadmap"],
  // "board": a comment can lift a column rule's refusal (TT-056).
  comment: ["comments", "note-comments", "canvas", "activity", "board", "home"],
  note: ["canvas", "activity"],
  note_group: ["canvas", "activity"],
  column: ["board", "roadmap", "my-work", "ideas"],
  board: ["board", "boards", "idea", "activity", "roadmap", "my-work", "home"],
  field: ["board", "fields", "ideas", "idea"],
  tag: ["board", "tags"],
  view: ["board"],
  project: ["projects", "boards", "board", "ideas", "idea", "sessions", "activity", "my-work", "home"],
  member: ["members", "projects", "boards", "board", "ideas", "idea", "activity", "users", "candidates", "assignees", "inventors", "my-work", "home", "mentionable", "notifications"],
  // My own events only (TT-059): the server sends them to nobody else.
  notification: ["notifications", "home"],
  idea: ["ideas", "idea", "activity", "roadmap", "home"],
  session: ["sessions", "session", "task-sessions", "home"],
};
const EVENTS = [
  "task.created", "task.updated", "task.moved", "task.deleted",
  "column.created", "column.updated", "column.deleted",
  "board.created", "board.updated", "board.deleted",
  "field.created", "field.updated", "field.deleted",
  "tag.updated", "view.created", "view.updated", "view.deleted",
  "link.created", "link.deleted", "comment.created", "comment.deleted",
  "project.created", "project.updated", "project.deleted",
  "idea.created", "idea.updated", "idea.deleted",
  "milestone.created", "milestone.updated", "milestone.deleted",
  "note.created", "note.updated", "note.deleted",
  "note_group.created", "note_group.updated", "note_group.deleted",
  "member.updated", "session.updated",
  "notification.created", "notification.read",
];

/** Refetch whatever changed on the server (MCP edits, other tabs) as soon as it happens. */
export function useLiveUpdates() {
  const qc = useQueryClient();
  useEffect(() => {
    const source = new EventSource("/api/events"); // the session cookie authenticates it
    const refresh = (e: MessageEvent) => {
      for (const key of AFFECTS[e.type.split(".")[0]] ?? [])
        qc.invalidateQueries({ queryKey: [key] });
    };
    EVENTS.forEach((name) => source.addEventListener(name, refresh));
    // After a dropped connection events may have been missed: load the canvas once again.
    let opened = false;
    source.onopen = () => {
      if (opened) qc.invalidateQueries({ queryKey: ["canvas"] });
      opened = true;
    };
    return () => source.close();
  }, [qc]);
}
