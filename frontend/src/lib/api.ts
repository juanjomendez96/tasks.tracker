import type {
  Board,
  BoardView,
  ClaudeSession,
  Column,
  ColumnRules,
  FieldApplies,
  FieldDef,
  FieldOption,
  FieldType,
  FieldValue,
  Filters,
  Idea,
  IdeaCounts,
  IdeaDetail,
  IdeaSort,
  IdeaStatus,
  Project,
  ProjectSettings,
  SavedView,
  SessionDetail,
  SessionFilters,
  TaskSession,
  TagInfo,
  Task,
  Activity,
  Comment,
  Priority,
  Subtask,
  ApiToken,
  ProjectActivity,
  SecurityEvent,
  Me,
  Member,
  Candidate,
  NotificationsPage,
  HomeData,
  MyWork,
  MyWorkStatus,
  MemberRole,
  User,
  AppRole,
  SignInState,
  EnrolStart,
  TaskLink,
  TaskRef,
  LinkKind,
  Kpis,
  People,
  KpiFilters,
  Milestone,
  Roadmap,
  RoadmapFilters,
  DrillQuery,
  DrillRow,
  Flow,
  Blockers,
  Forecast,
  MilestoneForecast,
  ReportRun,
  ReportRunDetail,
  ReportSchedule,
  ReportScheduleInput,
  Canvas,
  Note,
  NoteGroup,
  NoteGroupPatch,
  NotePatch,
  ProjectAccess,
  Preferences,
  SearchResults,
  ImageOwner,
  UploadedImage,
} from "./types";

let csrfToken = "";
/** The CSRF value of the signed-in session; sent on every write (see /api/auth/me). */
export const setCsrfToken = (value: string) => {
  csrfToken = value;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init.method && init.method !== "GET" ? { "X-CSRF-Token": csrfToken } : {}),
      // A Blob (an image upload, TT-071) goes as it is; the browser names its type.
      ...(init.body && !(init.body instanceof Blob) ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = Array.isArray(body.detail)
      ? body.detail.map((d: { msg: string }) => d.msg).join("; ")
      : body.detail?.toString();
    throw new ApiError(res.status, detail ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});
const qs = (params: Record<string, string | number | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : "";
};

export const api = {
  /** An image for a task or an idea (TT-071): the file is the body; the server checks the bytes. */
  uploadImage: (owner: ImageOwner, file: Blob) =>
    request<UploadedImage>(`/${owner.kind === "task" ? "tasks" : "ideas"}/${owner.id}/images`, {
      method: "POST",
      body: file,
    }),
  /** ⌘K search (TT-046): tasks and ideas the caller can see; `project` ranks its rows first. */
  search: (q: string, project: string | undefined, signal?: AbortSignal) =>
    request<SearchResults>(`/search${qs({ q, project })}`, { signal }),
  // analytics (project admins)
  kpis: (project: string, f: KpiFilters, tz: string) =>
    request<Kpis>(`/projects/${project}/analytics${qs({ ...f, tz })}`),
  flow: (project: string, f: KpiFilters, tz: string, review?: number) =>
    request<Flow>(`/projects/${project}/analytics/flow${qs({ ...f, tz, review })}`),
  blockers: (project: string, f: KpiFilters, tz: string) =>
    request<Blockers>(`/projects/${project}/analytics/blockers${qs({ ...f, tz })}`),
  reportSchedules: (project: string) => request<ReportSchedule[]>(`/projects/${project}/reports/schedules`),
  createReportSchedule: (project: string, data: ReportScheduleInput) =>
    request<ReportSchedule>(`/projects/${project}/reports/schedules`, send("POST", data)),
  updateReportSchedule: (project: string, id: number, data: Partial<ReportScheduleInput>) =>
    request<ReportSchedule>(`/projects/${project}/reports/schedules/${id}`, send("PATCH", data)),
  deleteReportSchedule: (project: string, id: number) =>
    request<void>(`/projects/${project}/reports/schedules/${id}`, send("DELETE")),
  runReportNow: (project: string, id: number) =>
    request<ReportRun>(`/projects/${project}/reports/schedules/${id}/run`, send("POST")),
  reportRuns: (project: string) => request<ReportRun[]>(`/projects/${project}/reports/runs`),
  reportRun: (project: string, id: number) => request<ReportRunDetail>(`/projects/${project}/reports/runs/${id}`),
  people: (project: string, f: KpiFilters, tz: string, review?: number) =>
    request<People>(`/projects/${project}/analytics/people${qs({ ...f, tz, review })}`),
  kpiTasks: (project: string, f: KpiFilters, tz: string, q: DrillQuery) =>
    request<DrillRow[]>(`/projects/${project}/analytics/tasks${qs({ ...f, tz, ...q })}`),
  forecast: (project: string, f: { board?: string; tag?: string }, tz: string, target?: string, by?: string) =>
    request<Forecast>(`/projects/${project}/analytics/forecast${qs({ board: f.board, tag: f.tag, tz, target, by })}`),
  milestoneForecasts: (project: string, tz: string) =>
    request<MilestoneForecast[]>(`/projects/${project}/analytics/forecast/milestones${qs({ tz })}`),

  // canvas (notes and groups of a project)
  canvas: (project: string) => request<Canvas>(`/projects/${project}/canvas`),
  createNote: (project: number, data: Partial<NotePatch> & { text: string }) =>
    request<Note>(`/projects/${project}/notes`, send("POST", data)),
  patchNote: (id: number, data: NotePatch) => request<Note>(`/notes/${id}`, send("PATCH", data)),
  deleteNote: (id: number) => request<void>(`/notes/${id}`, send("DELETE")),
  createGroup: (project: number, data: NoteGroupPatch) =>
    request<NoteGroup>(`/projects/${project}/note-groups`, send("POST", data)),
  patchGroup: (id: number, data: NoteGroupPatch) =>
    request<NoteGroup>(`/note-groups/${id}`, send("PATCH", data)),
  deleteGroup: (id: number) => request<void>(`/note-groups/${id}`, send("DELETE")),
  noteToIdea: (id: number, data: { title?: string; problem?: string }) =>
    request<Idea>(`/notes/${id}/to-idea`, send("POST", data)),
  noteToTask: (id: number, data: { board: number; column?: number; title?: string }) =>
    request<Task>(`/notes/${id}/to-task`, send("POST", data)),
  noteComments: (id: number) => request<Comment[]>(`/notes/${id}/comments`),
  addNoteComment: (id: number, body: string) =>
    request<Comment>(`/notes/${id}/comments`, send("POST", { body })),

  // roadmap (project admins)
  roadmap: (project: string, f: RoadmapFilters) => request<Roadmap>(`/projects/${project}/roadmap${qs({ ...f })}`),

  // milestones (project admins)
  milestones: (project: string | number) => request<Milestone[]>(`/projects/${project}/milestones`),
  createMilestone: (project: string | number, data: { name: string; target_date: string; description?: string }) =>
    request<Milestone>(`/projects/${project}/milestones`, send("POST", data)),
  updateMilestone: (id: number, data: { name?: string; target_date?: string; description?: string }) =>
    request<Milestone>(`/milestones/${id}`, send("PATCH", data)),
  deleteMilestone: (id: number) => request<void>(`/milestones/${id}`, send("DELETE")),

  // signing in
  me: () => request<Me>("/auth/me").catch((e) => (e instanceof ApiError && e.status === 401 ? null : Promise.reject(e))),
  signIn: (username: string, password: string) =>
    request<{ state: SignInState }>("/auth/sign-in", send("POST", { username, password })),
  enrolStart: () => request<EnrolStart>("/auth/enrol/start", send("POST", {})),
  enrolConfirm: (code: string) =>
    request<Me & { recovery_codes: string[] }>("/auth/enrol/confirm", send("POST", { code })),
  submitCode: (data: { code?: string; recovery_code?: string }) =>
    request<Me>("/auth/totp", send("POST", data)),
  signOut: () => request<void>("/auth/sign-out", send("POST", {})),
  changePassword: (current_password: string, new_password: string) =>
    request<void>("/auth/password", send("POST", { current_password, new_password })),
  preferences: () => request<Preferences>("/me/preferences"),
  setPreferences: (change: Partial<Preferences>) => request<Preferences>("/me/preferences", send("PATCH", change)),
  notifications: () => request<NotificationsPage>("/me/notifications"),
  markNotificationsRead: (which: { ids: number[] } | { all: true }) =>
    request<{ unread: number }>("/me/notifications/read", send("POST", which)),

  // the audit trail
  projectActivity: (projectId: number) => request<ProjectActivity[]>(`/projects/${projectId}/activity`),
  /** A board's latest column rule changes, newest first (TT-067). */
  ruleChanges: (boardId: number) => request<ProjectActivity[]>(`/boards/${boardId}/rules/changes`),
  securityEvents: () => request<SecurityEvent[]>("/security-events"),

  // personal API tokens
  tokens: () => request<ApiToken[]>("/tokens"),
  createToken: (data: { name: string; expires_at?: string }) =>
    request<ApiToken & { token: string }>("/tokens", send("POST", data)),
  revokeToken: (id: number) => request<void>(`/tokens/${id}`, send("DELETE")),

  // user administration (application admins)
  users: () => request<User[]>("/users"),
  createUser: (data: { username: string; password: string; app_role: AppRole }) =>
    request<User>("/users", send("POST", data)),
  updateUser: (id: number, data: { app_role?: AppRole; disabled?: boolean }) =>
    request<User>(`/users/${id}`, send("PATCH", data)),
  resetPassword: (id: number, password: string) =>
    request<User>(`/users/${id}/password-reset`, send("POST", { password })),
  resetMfa: (id: number) => request<User>(`/users/${id}/mfa-reset`, send("POST", {})),
  removeUser: (id: number) => request<User>(`/users/${id}/remove`, send("POST", {})),

  // projects & boards
  projects: () => request<Project[]>("/projects"),
  accessProjects: () => request<ProjectAccess[]>("/projects/access"),
  createProject: (data: { name: string; description?: string; color?: string; first_admin_username?: string }) =>
    request<Project>("/projects", send("POST", data)),
  deleteProject: (id: number) => request<void>(`/projects/${id}`, send("DELETE")),
  updateProject: (
    id: number,
    data: Partial<Pick<Project, "name" | "key" | "description" | "color">> & { settings?: Partial<ProjectSettings> },
  ) => request<Project>(`/projects/${id}`, send("PATCH", data)),
  members: (projectId: number) => request<Member[]>(`/projects/${projectId}/members`),
  memberCandidates: (projectId: number) => request<Candidate[]>(`/projects/${projectId}/member-candidates`),
  addMember: (projectId: number, data: { username: string; role: MemberRole }) =>
    request<Member>(`/projects/${projectId}/members`, send("POST", data)),
  setMemberRole: (projectId: number, userId: number, role: MemberRole) =>
    request<void>(`/projects/${projectId}/members/${userId}`, send("PATCH", { role })),
  removeMember: (projectId: number, userId: number) =>
    request<void>(`/projects/${projectId}/members/${userId}`, send("DELETE")),
  setBoardRole: (boardId: number, userId: number, role: MemberRole) =>
    request<void>(`/boards/${boardId}/members/${userId}`, send("PUT", { role })),
  clearBoardRole: (boardId: number, userId: number) =>
    request<void>(`/boards/${boardId}/members/${userId}`, send("DELETE")),
  allBoards: () => request<Board[]>("/boards"),
  /** Who may be assigned on a board: its editors and admins (TT-041). */
  assignees: (boardId: number) => request<Candidate[]>(`/boards/${boardId}/assignees`),
  /** My personal project, made on first use (TT-041). */
  personalProject: () => request<Project>("/me/personal"),
  myWork: (status: MyWorkStatus) => request<MyWork>(`/me/tasks${qs({ status })}`),
  /** Home (TT-064); `tz` decides which day is today for the highlights. */
  home: (tz: string) => request<HomeData>(`/me/home${qs({ tz })}`),
  boardView: (project: string, board: string) =>
    request<BoardView>(`/projects/${project}/boards/${board}`),
  createBoard: (projectId: number, data: { name: string; copy_columns_from?: number }) =>
    request<Board>(`/projects/${projectId}/boards`, send("POST", data)),
  updateBoard: (id: number, data: { name?: string; color?: string }) =>
    request<Board>(`/boards/${id}`, send("PATCH", data)),
  /** Replace the board's column rules (project admins, TT-056). */
  setBoardRules: (id: number, rules: ColumnRules) =>
    request<Board>(`/boards/${id}/rules`, send("PUT", { rules })),
  deleteBoard: (id: number, opts: { moveTo?: number; deleteTasks?: boolean } = {}) =>
    request<void>(
      `/boards/${id}${qs({ move_to: opts.moveTo, delete_tasks: opts.deleteTasks ? "true" : undefined })}`,
      send("DELETE"),
    ),
  reorderBoards: (projectId: number, ids: number[]) =>
    request<Board[]>(`/projects/${projectId}/boards/order`, send("PUT", { ids })),

  // columns
  addColumn: (boardId: number, data: { name: string }) =>
    request<Column>(`/boards/${boardId}/columns`, send("POST", data)),
  updateColumn: (
    id: number,
    data: { name?: string; color?: string; wip_limit?: number | null; is_done?: boolean },
  ) => request<Column>(`/columns/${id}`, send("PATCH", data)),
  reorderColumns: (boardId: number, ids: number[]) =>
    request<Column[]>(`/boards/${boardId}/columns/order`, send("PUT", { ids })),
  deleteColumn: (id: number, moveTo?: number) =>
    request<void>(`/columns/${id}${qs({ move_to: moveTo })}`, send("DELETE")),

  // custom fields, tag colours, views
  fields: (projectId: number) => request<FieldDef[]>(`/projects/${projectId}/fields`),
  createField: (
    projectId: number,
    data: { label: string; type: FieldType; options?: FieldOption[]; show_on_card?: boolean; applies_to?: FieldApplies },
  ) => request<FieldDef>(`/projects/${projectId}/fields`, send("POST", data)),
  updateField: (
    id: number,
    data: { label?: string; options?: FieldOption[]; show_on_card?: boolean; applies_to?: FieldApplies },
  ) => request<FieldDef>(`/fields/${id}`, send("PATCH", data)),
  deleteField: (id: number) => request<void>(`/fields/${id}`, send("DELETE")),
  tags: (projectId: number) => request<TagInfo[]>(`/projects/${projectId}/tags`),
  setTagColor: (projectId: number, name: string, color: string) =>
    request<TagInfo>(`/projects/${projectId}/tags/${encodeURIComponent(name)}`, send("PUT", { color })),
  clearTagColor: (projectId: number, name: string) =>
    request<void>(`/projects/${projectId}/tags/${encodeURIComponent(name)}`, send("DELETE")),
  createView: (boardId: number, data: { name: string; filters: Filters }) =>
    request<SavedView>(`/boards/${boardId}/views`, send("POST", data)),
  updateView: (id: number, data: { name?: string; filters?: Filters }) =>
    request<SavedView>(`/views/${id}`, send("PATCH", data)),
  deleteView: (id: number) => request<void>(`/views/${id}`, send("DELETE")),

  // tasks
  createTask: (data: {
    project_id: number;
    board_id?: number;
    column_id?: number;
    title: string;
    parent_id?: number;
    description?: string;
    priority?: Priority;
    due_date?: string;
    start_date?: string;
    tags?: string[];
    assignee_id?: number;
  }) =>
    request<Task>("/tasks", send("POST", data)),
  updateTask: (
    id: number,
    data: Partial<
      Pick<
        Task,
        "title" | "description" | "output" | "pull_requests" | "priority" | "tags" | "due_date" | "start_date" | "milestone_id" | "assignee_id"
      >
    > & {
      fields?: Record<string, FieldValue | null>;
    },
  ) => request<Task>(`/tasks/${id}`, send("PATCH", data)),
  moveTask: (id: number, data: { column_id: number; after_id?: number; before_id?: number }) =>
    request<Task>(`/tasks/${id}/move`, send("POST", data)),
  deleteTask: (id: number) => request<void>(`/tasks/${id}`, send("DELETE")),
  task: (id: number) => request<Task>(`/tasks/${id}`),

  // links between tasks
  taskSubtasks: (id: number) => request<Subtask[]>(`/tasks/${id}/subtasks`),
  taskParent: (id: number) => request<TaskRef | null>(`/tasks/${id}/parent`),
  taskComments: (id: number) => request<Comment[]>(`/tasks/${id}/comments`),
  addComment: (id: number, body: string) =>
    request<Comment>(`/tasks/${id}/comments`, send("POST", { body })),
  deleteComment: (id: number) => request<void>(`/comments/${id}`, send("DELETE")),
  mentionable: (taskId: number) => request<Candidate[]>(`/tasks/${taskId}/mentionable`),
  taskActivity: (id: number) => request<Activity[]>(`/tasks/${id}/activity`),
  taskLinks: (id: number) => request<TaskLink[]>(`/tasks/${id}/links`),
  addLink: (id: number, data: { other_id: number; kind: LinkKind }) =>
    request<TaskLink>(`/tasks/${id}/links`, send("POST", data)),
  removeLink: (linkId: number) => request<void>(`/links/${linkId}`, send("DELETE")),
  taskRefs: (projectId: number, q: string, exclude: number) =>
    request<TaskRef[]>(`/projects/${projectId}/task-refs${qs({ q, exclude })}`),

  // ideas
  ideas: (p: IdeaQuery = {}) => request<Idea[]>(`/ideas${qs(p)}`),
  ideaCounts: (p: Omit<IdeaQuery, "status" | "sort"> = {}) => request<IdeaCounts>(`/ideas/counts${qs(p)}`),
  idea: (id: number) => request<IdeaDetail>(`/ideas/${id}`),
  createIdea: (data: Partial<Idea> & { project_id: number; title: string }) =>
    request<Idea>("/ideas", send("POST", data)),
  updateIdea: (
    id: number,
    data: Partial<
      Omit<Idea, "id" | "project_id" | "created_at" | "task_count" | "inventor" | "inventor_access" | "tasks" | "tasks_done" | "fields">
    > & { fields?: Record<string, FieldValue | null> }, // merged; null clears a key (TT-070)
  ) => request<Idea>(`/ideas/${id}`, send("PATCH", data)),
  ideaInventors: (id: number) => request<Candidate[]>(`/ideas/${id}/inventors`),
  deleteIdea: (id: number) => request<void>(`/ideas/${id}`, send("DELETE")),
  promoteIdea: (id: number, data: { board_id?: number; column_id?: number; titles?: string[] }) =>
    request<Task[]>(`/ideas/${id}/promote`, send("POST", data)),

  // sessions
  sessions: (filters: SessionFilters = {}) => {
    const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
    return request<ClaudeSession[]>(`/sessions${q.size ? `?${q}` : ""}`);
  },
  session: (ref: number | string) => request<SessionDetail>(`/sessions/${encodeURIComponent(String(ref))}`),
  taskSessions: (taskId: number) => request<TaskSession[]>(`/tasks/${taskId}/sessions`),
};

export type IdeaStatusFilter = IdeaStatus | "open";
export type IdeaQuery = { project?: number; status?: string; tag?: string; inventor?: string; sort?: IdeaSort };
