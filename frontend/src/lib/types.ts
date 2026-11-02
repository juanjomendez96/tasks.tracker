export type Priority = "low" | "medium" | "high" | "urgent";
export type Source = "ui" | "mcp" | "api";
export type FieldType = "text" | "number" | "select" | "date" | "checkbox" | "url";
export type FieldValue = string | number | boolean;

export interface ProjectSettings {
  priority_colors: Partial<Record<Priority, string>>;
}

export interface Project {
  id: number;
  slug: string;
  key: string; // prefix of task keys: TT in TT-001
  name: string;
  description: string;
  color: string;
  icon: string;
  archived: boolean;
  settings: ProjectSettings;
  /** The caller's role here; the server refuses what it does not allow. */
  my_role: MemberRole | null;
}

export type MemberRole = "admin" | "editor" | "reviewer" | "auditor";

export interface Member {
  user_id: number;
  username: string;
  role: MemberRole;
  boards: { board_id: number; role: MemberRole }[]; // roles of their own on single boards
}

export interface Board {
  id: number;
  project_id: number;
  name: string;
  slug: string;
  position: number;
  color: string | null;
}

export interface FieldOption {
  value: string;
  color: string | null;
}

export interface FieldDef {
  id: number;
  project_id: number;
  key: string;
  label: string;
  type: FieldType;
  options: FieldOption[];
  position: number;
  show_on_card: boolean;
}

export interface TagInfo {
  name: string;
  color: string | null;
  count: number;
}

export interface Task {
  id: number;
  number: number;
  key: string; // TT-001
  project_id: number;
  column_id: number;
  title: string;
  description: string;
  output: string;
  pull_requests: string[];
  priority: Priority;
  tags: string[];
  position: number;
  due_date: string | null;
  source: Source;
  fields: Record<string, FieldValue>;
  idea_id: number | null;
  parent_id: number | null; // set on a subtask
  subtask_count: number;
  subtasks_done: number;
  parent_key: string | null; // "TT-003" on a subtask
  link_count: number;
  blocked: boolean; // an unfinished task blocks this one
  created_at: string;
  updated_at: string;
}

/** A link as seen from one task; the server stores each relationship once. */
export type LinkKind =
  | "relates_to"
  | "blocks"
  | "blocked_by"
  | "causes"
  | "caused_by"
  | "duplicates"
  | "duplicated_by"
  | "follows_up"
  | "followed_up_by";

export interface TaskRef {
  id: number;
  key: string;
  title: string;
  column_name: string;
  board_name: string;
  board_slug: string;
  is_done: boolean;
}

export interface Activity {
  id: number;
  action: string;
  actor: string; // "user" or "claude": the channel
  actor_name: string | null; // who; null for entries made before accounts existed
  summary: string; // e.g. "Moved from Todo to Done"
  created_at: string;
}

export interface Comment {
  id: number;
  task_id: number;
  author: string; // "user" or "claude"
  body: string;
  created_at: string;
}

/** A subtask as listed under its parent: the task plus where it sits (it may be on another board). */
export interface Subtask extends Task {
  column_name: string;
  board_name: string;
  board_slug: string;
  is_done: boolean;
}

export interface TaskLink {
  id: number;
  kind: LinkKind;
  label: string; // e.g. "is blocked by"
  other: TaskRef;
}

export interface Column {
  id: number;
  board_id: number;
  name: string;
  position: number;
  wip_limit: number | null;
  is_done: boolean;
  color: string | null;
  tasks: Task[];
}

/** Filters that can be applied to a board and saved as a view. */
export interface Filters {
  q?: string;
  priority?: Priority[];
  tags?: string[];
  source?: "claude" | "me";
  due?: "overdue" | "week" | "none";
  /** select fields: any of the listed values; checkbox fields: "true"/"false". */
  fields?: Record<string, string[]>;
}

export interface SavedView {
  id: number;
  board_id: number;
  name: string;
  filters: Filters;
  position: number;
}

export interface BoardView {
  project: Project;
  boards: Board[];
  board: Board;
  columns: Column[];
  views: SavedView[];
  fields: FieldDef[];
  tags: TagInfo[];
}

export type IdeaStatus = "new" | "exploring" | "promoted" | "discarded";

export interface Idea {
  id: number;
  project_id: number;
  title: string;
  body: string;
  problem: string;
  outcome: string;
  impact: number | null;
  effort: number | null;
  links: string[];
  tags: string[];
  status: IdeaStatus;
  created_at: string;
  task_count: number;
}

export interface IdeaTaskRef {
  id: number;
  title: string;
  board_slug: string;
  board_name: string;
  column_name: string;
}

export interface IdeaDetail extends Idea {
  tasks: IdeaTaskRef[];
}

export type IdeaSort = "newest" | "impact" | "effort" | "quick_wins";

export interface ClaudeSession {
  id: number;
  external_session_id: string;
  project_id: number | null;
  title: string;
  summary: string;
  notes: { at: string; text: string }[];
  cwd: string | null;
  git_branch: string | null;
  model: string | null;
  started_at: string;
  ended_at: string | null;
}

export interface SessionDetail extends ClaudeSession {
  tasks: { task_id: number; title: string; relation: string }[];
}

export type SignInState = "totp_required" | "enrol_required";
export type AppRole = "admin" | "user" | "auditor";
export type Me = {
  id: number;
  username: string;
  display_name: string;
  app_role: AppRole;
  must_change_password: boolean;
  csrf_token: string;
};
export type EnrolStart = { otpauth_uri: string; qr_svg: string };
export type User = {
  id: number;
  username: string;
  display_name: string;
  app_role: AppRole;
  must_change_password: boolean;
  disabled: boolean;
  locked: boolean;
  mfa_enrolled: boolean;
  created_at: string;
};
export type ApiToken = {
  id: number;
  name: string;
  token_prefix: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
};
export type ProjectActivity = {
  id: number;
  entity_type: string;
  entity_id: number;
  action: string;
  actor: string;
  actor_name: string | null;
  summary: string;
  created_at: string;
};
export type SecurityEvent = {
  id: number;
  action: string;
  actor_name: string | null;
  actor: string;
  summary: string;
  created_at: string;
};
