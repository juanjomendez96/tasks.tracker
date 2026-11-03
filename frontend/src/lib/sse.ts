import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

// Server event family → query keys to refetch.
const AFFECTS: Record<string, string[]> = {
  task: ["board", "idea", "sessions", "links", "taskrefs", "activity", "subtasks", "parent", "roadmap", "tags"],
  link: ["board", "links", "activity", "roadmap"],
  milestone: ["milestones", "board", "activity", "roadmap"],
  comment: ["comments", "activity"],
  column: ["board", "roadmap"],
  board: ["board", "boards", "idea", "activity", "roadmap"],
  field: ["board"],
  tag: ["board", "tags"],
  view: ["board"],
  project: ["projects", "boards", "board", "ideas", "idea", "sessions", "activity"],
  member: ["members", "projects", "boards", "board", "ideas", "idea", "activity"],
  idea: ["ideas", "idea", "activity", "roadmap"],
  session: ["sessions", "session"],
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
  "member.updated", "session.updated",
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
    return () => source.close();
  }, [qc]);
}
