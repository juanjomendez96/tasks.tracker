import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { BoardView, MyWorkStatus, SessionFilters } from "./types";
import type { IdeaQuery } from "./api";

export const useProjects = () => useQuery({ queryKey: ["projects"], queryFn: api.projects });
/** ⌘K search (TT-046). A newer `q` cancels the request still running for the older one. */
export const useSearch = (q: string, project: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ["search", q, project],
    queryFn: ({ signal }) => api.search(q, project, signal),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });
export const useUsers = () => useQuery({ queryKey: ["users"], queryFn: api.users });
/** Every project with its number of admins, for the Administration page (application admins only, TT-026). */
export const useAccessProjects = () => useQuery({ queryKey: ["access-projects"], queryFn: api.accessProjects });
export const useMembers = (projectId: number) =>
  useQuery({ queryKey: ["members", projectId], queryFn: () => api.members(projectId) });
export const useCandidates = (projectId: number, enabled: boolean) =>
  useQuery({ queryKey: ["candidates", projectId], queryFn: () => api.memberCandidates(projectId), enabled });
export const useTokens = () => useQuery({ queryKey: ["tokens"], queryFn: api.tokens });
export const useProjectActivity = (projectId: number) =>
  useQuery({ queryKey: ["activity", "project", projectId], queryFn: () => api.projectActivity(projectId) });
export const useSecurityEvents = () =>
  useQuery({ queryKey: ["security-events"], queryFn: api.securityEvents });
export const useAllBoards = () => useQuery({ queryKey: ["boards"], queryFn: api.allBoards });
/** Who may be assigned on a board (TT-041). */
export const useAssignees = (boardId: number) =>
  useQuery({ queryKey: ["assignees", boardId], queryFn: () => api.assignees(boardId) });
/** My work: tasks assigned to me and my personal tasks (TT-041). */
export const useMyWork = (status: MyWorkStatus) =>
  useQuery({ queryKey: ["my-work", status], queryFn: () => api.myWork(status) });
/** Home (TT-064): highlights, my projects, recent changes and mentions, on this browser's day. */
export const useHome = () =>
  useQuery({ queryKey: ["home"], queryFn: () => api.home(Intl.DateTimeFormat().resolvedOptions().timeZone) });
export const useBoardView = (project: string, board: string) =>
  useQuery({
    queryKey: ["board", project, board],
    queryFn: () => api.boardView(project, board),
    enabled: !!project && !!board,
  });
/** The project's milestones; only project admins may ask, so pass `enabled` = false for others. */
export const useMilestones = (project: string | number, enabled = true) =>
  useQuery({ queryKey: ["milestones", project], queryFn: () => api.milestones(project), enabled });
/** Every tag of the project (all boards), without loading any board. */
/** Every custom field definition of the project, whatever it applies to (TT-070). */
export const useFields = (projectId: number | undefined) =>
  useQuery({
    queryKey: ["fields", projectId],
    queryFn: () => api.fields(projectId as number),
    enabled: projectId !== undefined,
  });
export const useTags = (projectId: number | undefined) =>
  useQuery({
    queryKey: ["tags", projectId],
    queryFn: () => api.tags(projectId as number),
    enabled: projectId !== undefined,
  });
export const useIdeaCounts = (p: Omit<IdeaQuery, "status" | "sort">, enabled = true) =>
  useQuery({ queryKey: ["ideas", "counts", p], queryFn: () => api.ideaCounts(p), enabled });
export const useIdeas = (
  p: IdeaQuery,
  enabled = true,
) => useQuery({ queryKey: ["ideas", p], queryFn: () => api.ideas(p), enabled });
export const useIdeaInventors = (id: number) =>
  useQuery({ queryKey: ["inventors", id], queryFn: () => api.ideaInventors(id) });
export const useIdea = (id: number | null) =>
  useQuery({ queryKey: ["idea", id], queryFn: () => api.idea(id as number), enabled: id !== null });
export const useSessions = (filters: SessionFilters = {}) =>
  useQuery({ queryKey: ["sessions", filters], queryFn: () => api.sessions(filters) });
export const useSession = (ref: number | string | null) =>
  useQuery({
    queryKey: ["session", ref],
    queryFn: () => api.session(ref as number | string),
    enabled: ref !== null,
  });
export const useTaskSessions = (taskId: number) =>
  useQuery({ queryKey: ["task-sessions", taskId], queryFn: () => api.taskSessions(taskId) });

export const useSubtasks = (id: number) =>
  useQuery({ queryKey: ["subtasks", id], queryFn: () => api.taskSubtasks(id) });
export const useTaskParent = (id: number, hasParent: boolean) =>
  useQuery({ queryKey: ["parent", id], queryFn: () => api.taskParent(id), enabled: hasParent });

export const useTaskComments = (id: number) =>
  useQuery({ queryKey: ["comments", id], queryFn: () => api.taskComments(id) });
/** Who can be @mentioned in a task's comments (TT-059). */
export const useMentionable = (taskId: number) =>
  useQuery({ queryKey: ["mentionable", taskId], queryFn: () => api.mentionable(taskId) });
/** My notifications (TT-059); live events refresh them. */
export const useNotifications = () => useQuery({ queryKey: ["notifications"], queryFn: api.notifications });

export const useCanvas = (project: string) =>
  useQuery({ queryKey: ["canvas", project], queryFn: () => api.canvas(project), enabled: !!project });
export const useNoteComments = (id: number) =>
  useQuery({ queryKey: ["note-comments", id], queryFn: () => api.noteComments(id) });

export const useTaskActivity = (id: number) =>
  useQuery({ queryKey: ["activity", id], queryFn: () => api.taskActivity(id) });

export const useTaskLinks = (id: number) =>
  useQuery({ queryKey: ["links", id], queryFn: () => api.taskLinks(id) });
/** Tasks of a project matching a title fragment, for the link picker. */
export const useTaskRefs = (projectId: number, q: string, exclude: number) =>
  useQuery({
    queryKey: ["taskrefs", projectId, q, exclude],
    queryFn: () => api.taskRefs(projectId, q, exclude),
    placeholderData: keepPreviousData,
  });

/** Move with an optimistic cache update so the card lands instantly; the server result wins. */
export function useMoveTask(project: string, board: string) {
  const qc = useQueryClient();
  const key = ["board", project, board];
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; column_id: number; after_id?: number; before_id?: number }) =>
      api.moveTask(id, data),
    onMutate: async ({ id, column_id, after_id, before_id }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<BoardView>(key);
      if (previous) {
        const task = previous.columns.flatMap((c) => c.tasks).find((t) => t.id === id);
        if (task) {
          const columns = previous.columns.map((c) => ({
            ...c,
            tasks: c.tasks.filter((t) => t.id !== id),
          }));
          const target = columns.find((c) => c.id === column_id);
          if (target) {
            const at = after_id
              ? target.tasks.findIndex((t) => t.id === after_id) + 1
              : before_id
                ? target.tasks.findIndex((t) => t.id === before_id)
                : target.tasks.length;
            target.tasks.splice(Math.max(at, 0), 0, { ...task, column_id });
          }
          qc.setQueryData<BoardView>(key, { ...previous, columns });
        }
      }
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(key, ctx.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: ["board"] }),
  });
}

/** A mutation that refetches the given query-key prefixes when it succeeds. */
export function useInvalidating<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  keys: string[],
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
}
