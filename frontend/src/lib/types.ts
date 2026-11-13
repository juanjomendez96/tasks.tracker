export type Priority = "low" | "medium" | "high" | "urgent";
export type Source = "ui" | "mcp" | "api";
export type FieldApplies = "tasks" | "ideas" | "both"; // what a custom field is for (TT-070)
export type FieldType = "text" | "number" | "select" | "date" | "checkbox" | "url";
export type FieldValue = string | number | boolean;

export interface ProjectSettings {
  priority_colors: Partial<Record<Priority, string>>;
  people_metrics: boolean; // the Analytics People tab (TT-024); on by default
}

/** A project as the Users page manages its access (TT-026): every project, for application admins. */
export interface ProjectAccess {
  id: number;
  name: string;
  slug: string;
  admins: number; // project admins; 0: only application admins manage it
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
  /** The caller's own personal project (TT-041): nobody else ever sees it. */
  personal: boolean;
}

export type MemberRole = "admin" | "editor" | "reviewer" | "auditor";

export interface Member {
  user_id: number;
  username: string;
  role: MemberRole;
  boards: { board_id: number; role: MemberRole }[]; // roles of their own on single boards
}

/** One column rule that is on (TT-056): the columns it applies to and its value, if it has one. */
export interface ColumnRule {
  columns: number[];
  value: unknown;
}

/** A board's column rules by rule id (see lib/columnRules.ts); a rule that is off is absent. */
export type ColumnRules = Record<string, ColumnRule>;

export interface Board {
  id: number;
  project_id: number;
  name: string;
  slug: string;
  position: number;
  color: string | null;
  rules: ColumnRules;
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
  applies_to: FieldApplies;
}

export interface TagInfo {
  name: string;
  color: string | null;
  count: number;
}

export interface MilestoneRef {
  id: number;
  name: string;
  target_date: string;
}

export interface Milestone extends MilestoneRef {
  project_id: number;
  description: string;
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
  start_date: string | null; // not after due_date
  milestone_id: number | null;
  milestone: MilestoneRef | null;
  source: Source;
  fields: Record<string, FieldValue>;
  idea_id: number | null;
  parent_id: number | null; // set on a subtask
  subtask_count: number;
  subtasks_done: number;
  parent_key: string | null; // "TT-003" on a subtask
  link_count: number;
  blocked: boolean; // an unfinished task blocks this one
  assignee_id: number | null; // TT-041
  assignee: string | null; // the assignee's username
  assignee_access: boolean; // false once the assignee can no longer see the task
  /** The columns of its board it may not enter now, for me, and why (TT-056); computed by the server. */
  refused: Record<string, string[]>;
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
  task_id: number | null; // a comment belongs to a task or to a canvas note
  note_id: number | null;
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
  /** "me", "none" (unassigned) or a username (TT-041). */
  assignee?: string;
  /** A milestone id, or "none" for tasks without one (TT-055). */
  milestone?: string;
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
  inventor_id: number | null; // TT-047
  inventor: string | null; // the inventor's username
  inventor_access: boolean; // false once the inventor can no longer see the project
  fields: Record<string, FieldValue>; // custom field values by key (TT-070)
  tasks: IdeaTaskRef[]; // the tasks it was turned into (TT-058)
  tasks_done: number; // how many of them are in a done column
}

export interface IdeaTaskRef {
  id: number;
  key: string;
  title: string;
  board_slug: string;
  board_name: string;
  column_name: string;
  done: boolean;
}

export type IdeaDetail = Idea;

/** Ideas per status within access, with the list's filters (TT-058). */
export interface IdeaCounts {
  new: number;
  exploring: number;
  promoted: number;
  discarded: number;
  open: number;
  all: number;
  done: number;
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
  user_id: number | null; // the person whose session it is
  web_session_id: string | null;
  transcript_path: string | null; // the path only
  git_commit: string | null;
  claude_code_version: string | null;
  start_source: string | null;
  end_reason: string | null;
  last_active_at: string | null;
  parent_id: number | null; // the session that started this background agent (TT-027)
  agent_type: string | null;
  status: SessionStatus;
}

export type SessionStatus = "open" | "ended" | "not_closed";
export type SessionFilters = { project?: string; branch?: string; status?: string; since?: string; until?: string };

/** A session that touched a task (the task dialog's list). */
export interface TaskSession {
  id: number;
  external_session_id: string;
  title: string;
  relation: "created" | "worked_on" | "completed";
  status: SessionStatus;
  started_at: string;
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
  /** When this browser session ends (ISO), fixed at sign-in (TT-053). */
  session_expires_at: string;
};
/** The signed-in person's own display preferences (TT-040, GET/PATCH /api/me/preferences). */
export type ThemeMode = "light" | "dark" | "system";
export type Preferences = { theme: string; mode: ThemeMode };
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
  removed: boolean; // disabled and a member of no project
  projects: { project_id: number; name: string; role: MemberRole }[]; // only projects the caller can see
};
/** An active person who is not in a project yet (the Members picker). */
export type Candidate = { id: number; username: string; display_name: string };

/** One of my notifications (TT-059): only mentions so far. `task` is null once I cannot see it. */
export interface AppNotification {
  id: number;
  kind: "mention";
  actor: "user" | "claude";
  actor_username: string | null;
  created_at: string;
  read_at: string | null;
  access: boolean;
  task: { id: number; key: string; title: string; project_slug: string; board_slug: string } | null;
  comment_id: number | null;
}

export interface NotificationsPage {
  items: AppNotification[];
  unread: number;
}

/** A board that holds some of my work (TT-041), with its columns for the card's picker. */
export interface MyBoard {
  id: number;
  slug: string;
  name: string;
  project_id: number;
  project_slug: string;
  project_name: string;
  project_color: string;
  personal: boolean;
  can_write: boolean;
  columns: Omit<Column, "tasks">[];
}

export interface MyWork {
  personal: Project;
  boards: MyBoard[];
  tasks: Task[];
}

export type MyWorkStatus = "open" | "done" | "all";

/** Home (TT-064): a task as Home links to it, on its own board. */
export interface HomeTask {
  id: number;
  key: string;
  title: string;
  due_date: string | null;
  project_slug: string;
  board_slug: string;
}

export interface HomeProject {
  id: number;
  slug: string;
  key: string;
  name: string;
  color: string;
  my_role: string;
  board_slug: string | null;
  open_tasks: number;
  assigned_to_me: number;
  last_seen: string | null;
  /** Task changes by others since my last visit; null: never visited. */
  changed: number | null;
  /** Analytics' numbers, project admins only (TT-036). */
  kpis: { period: number; throughput: number; overdue: number; wip: number; wip_over_limit: number } | null;
}

export interface HomeChange {
  id: number;
  action: string;
  actor: "user" | "claude";
  actor_name: string | null;
  summary: string;
  created_at: string;
  task: HomeTask;
}

export type HighlightKind = "overdue" | "due_today" | "due_week" | "in_progress" | "blocked" | "blocking";

/** TT-065: one of my tasks and its first done entry. */
export interface HomeDone {
  task: HomeTask;
  at: string;
}

/** TT-065: my own numbers, never anyone else's; each count is its list's length. */
export interface HomeNumbers {
  period: number;
  weeks: { week: string; tasks: HomeDone[] }[];
  lead: { median_days: number | null; p85_days: number | null; tasks: HomeDone[] };
  ideas: Idea[];
}

export interface HomeSession {
  id: number;
  title: string;
  project_slug: string | null;
  project_name: string | null;
  git_branch: string | null;
  agent_type: string | null;
  started_at: string;
  agents: HomeSession[];
}

export interface HomeData {
  highlights: Record<HighlightKind, HomeTask[]>;
  projects: HomeProject[];
  changes: HomeChange[];
  mentions: AppNotification[];
  numbers: HomeNumbers;
  ideas_and_claude: { ideas: Idea[]; open_ideas: number; sessions: HomeSession[] };
}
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

// --- Analytics: exactly what the API returns; the page only formats it ---------------------
export interface Duration {
  median_days: number | null;
  p85_days: number | null;
  count: number;
}
export interface AgedTask {
  task_id: number;
  key: string;
  title: string;
  age_days: number;
}
export interface ClaudeShareTotals {
  created_claude: number;
  created_user: number;
  created_share: number | null;
  activity_claude: number;
  activity_user: number;
  activity_share: number | null;
}
export interface Kpis {
  period: number;
  tz: string;
  window_start: string;
  window_end: string;
  throughput: { total: number; weeks: { week: string; count: number }[] };
  lead_time: Duration;
  cycle_time: Duration;
  wip: {
    total: number;
    over_limit_count: number;
    columns: {
      column_id: number;
      name: string;
      board_id: number;
      board_name: string;
      count: number;
      wip_limit: number | null;
      over_limit: boolean;
    }[];
  };
  blocked: { count: number; tasks: AgedTask[] };
  overdue: { count: number; tasks: (AgedTask & { due_date: string; days_overdue: number })[] };
  oldest_open: { tasks: AgedTask[] };
  created_vs_completed: { weeks: { week: string; created: number; completed: number; net: number }[] };
  claude_share: { weeks: (ClaudeShareTotals & { week: string })[]; totals: ClaudeShareTotals };
  ideas_funnel: { new: number; exploring: number; promoted: number; discarded: number; tasks_from_ideas: number };
  completion: { rate: number | null; done: number; created: number };
  done_by: { board: GroupCount[]; tag: GroupCount[]; priority: GroupCount[] };
  lead_trend: { week: string; median_days: number | null; p85_days: number | null; count: number }[];
  on_time: { on_time: number; late: number; no_due_date: number };
  dates: {
    due_soon_7: number;
    due_soon_14: number;
    overdue_age: GroupCount[]; // keys 1-7, 8-30, 31+
    no_due: number;
    open_total: number;
    no_due_share: number | null;
    planned: { count: number; median_planned_days: number | null; median_actual_days: number | null; longer: number };
  };
  milestones: { milestone_id: number; name: string; target_date: string; done: number; total: number; at_risk: boolean }[];
  boards: BoardRow[]; // board comparison, empty with a board filter (TT-020)
  subtasks: { parents: number; fully_done: number; share: number | null; ready_to_close: number } | null;
}
/** A group of done tasks or overdue tasks; `key` is what the drill-down takes. */
export interface GroupCount {
  key: string;
  label: string;
  count: number;
}
/** When the open tasks of a target are likely done (TT-021); dates are null without a forecast. */
export interface Forecast {
  target: string;
  remaining: number;
  enough_history: boolean;
  history_start: string;
  history_end: string;
  history: number[];
  history_done: number;
  p50: string | null;
  p85: string | null;
  p95: string | null;
  beyond_horizon: boolean;
  by: string | null;
  by_count: number | null;
  runs: number;
}
export interface MilestoneForecast {
  milestone_id: number;
  name: string;
  target_date: string;
  remaining: number;
  enough_history: boolean;
  p85: string | null;
  beyond_horizon: boolean;
  late: boolean | null;
}
export interface KpiFilters {
  period: number;
  board?: string;
  tag?: string;
}
/** Which number (or chart point) a task list explains. */
/** One board in the board comparison (TT-020). */
export interface BoardRow {
  board_id: number;
  name: string;
  slug: string;
  open: number;
  done: number;
  in_progress: number;
  wip_limit: number | null;
  columns_over_limit: number;
  blocked: number;
  overdue: number;
  lead_median_days: number | null;
  lead_count: number;
  sent_back: number;
  rework_rate: number | null;
}
export interface DrillQuery {
  kpi: string;
  board?: string; // a board slug: overrides the page's board filter for this list (TT-020)
  week?: string;
  column?: number;
  actor?: "claude" | "user";
  group?: string; // done_by: board:<slug>, tag:<name> ("tag:" = no tag), priority:<p>
  days?: 7 | 14; // due_soon
  bucket?: string; // overdue_age: 1-7, 8-30, 31+
  milestone?: number; // milestone
  review?: number; // reviewed: the review column (TT-018)
  target?: string; // forecast_remaining, forecast_history: open or milestone:<id>
  person?: string; // person_*: a user id or "claude" (TT-024)
}
/** One person's numbers on the People tab (TT-024). */
export interface PersonRow {
  person: string;
  username: string;
  display_name: string;
  status: "active" | "disabled" | "removed";
  is_claude: boolean;
  done: number;
  created: number;
  commented: number;
  reviews_passed: number | null;
  reviews_sent_back: number | null;
  lead_median_days: number | null;
  cycle_median_days: number | null;
  open_created: number;
  via_claude: number;
}
export interface People {
  review_column_id: number | null;
  has_review_column: boolean;
  columns: { column_id: number; name: string; board_name: string }[];
  rows: PersonRow[];
}
export interface DrillRow {
  task_id: number;
  key: string;
  title: string;
  board_name: string;
  board_slug: string;
  column_name: string;
  at: string;
  days: number | null; // days late or overdue, actual minus planned, or days in a column
  from_column?: string | null; // sent_back: the column it left
  to_column?: string | null; // sent_back: the column it went to
  blocked_days?: number | null; // TT-019: days blocked, or the longest current block
}

// --- Flow tab (TT-018) ----------------------------------------------------------
export interface ColumnTime {
  column_id: number;
  name: string;
  board_id: number | null;
  board_name: string | null;
  is_done: boolean;
  median_days: number | null;
  p85_days: number | null;
  count: number;
  waiting: number;
}
export interface Flow {
  period: number;
  window_start: string;
  window_end: string;
  columns: ColumnTime[];
  review_column_id: number | null;
  review_column_name: string | null;
  reviewed: Duration | null;
  sent_back: { tasks: number; moves: number; done: number; rate: number | null };
  cumulative_flow: {
    columns: { column_id: number; name: string; board_name: string; is_done: boolean }[];
    points: { day: string; counts: number[] }[];
  };
  cycle_scatter: {
    points: { task_id: number; key: string; title: string; board_slug: string; done_at: string; days: number }[];
    median_days: number | null;
    p85_days: number | null;
  };
  age: GroupCount[];
  open_total: number;
}
/** The Blockers tab (TT-019). */
export interface TopBlocker {
  task_id: number;
  key: string;
  title: string;
  board_name: string;
  board_slug: string;
  blocks: number;
  longest_days: number;
}
export interface Blockers {
  sample: number;
  blocked_count: number;
  median_blocked_days: number | null;
  share_blocked: number | null;
  weeks: { week: string; count: number }[];
  top: TopBlocker[];
  top_total: number;
}

// --- Roadmap (project admins) ---------------------------------------------------
export interface RoadmapBar {
  task: TaskRef;
  priority: Priority;
  start: string; // first day of the bar (start date, else creation date)
  end: string; // last day: the due date
  row: number; // within its lane
  done: boolean;
  overdue: boolean;
  conflict: boolean; // a blocker is due after this task starts
  parent_id: number | null;
  milestone_id: number | null;
  status_color: string | null; // the column's own colour
  status_rank: number; // the column's place on its board, 0 = first
}
export interface RoadmapLane {
  board: { slug: string; name: string; color: string | null };
  rows: RoadmapBar[];
}
export interface RoadmapDependency {
  from_id: number; // the blocker
  to_id: number; // the blocked task
  conflict: boolean;
}
export interface RoadmapUnscheduled {
  task: TaskRef;
  priority: Priority;
  start_date: string | null;
}
export interface RoadmapIdea {
  id: number;
  project_id: number;
  title: string;
  impact: number | null;
  effort: number | null;
  status: IdeaStatus;
  tags: string[];
}
export interface RoadmapMilestone extends Milestone {
  done: number;
  total: number;
  late: boolean;
}
export interface Roadmap {
  today: string; // the server's date: the today line, overdue flags and creation dates agree
  window: { start: string; end: string };
  lanes: RoadmapLane[];
  dependencies: RoadmapDependency[];
  unscheduled: RoadmapUnscheduled[];
  later: RoadmapIdea[];
  milestones: RoadmapMilestone[];
}
export interface RoadmapFilters {
  board?: string;
  tag?: string;
  milestone?: string; // a milestone id or "none" (TT-055)
  months?: number;
}
export type Zoom = "day" | "week" | "month" | "quarter";

// --- Canvas ---------------------------------------------------------------------
export type NoteColor = "yellow" | "blue" | "green" | "pink" | "grey";

export interface Note {
  id: number;
  project_id: number;
  group_id: number | null;
  text: string;
  color: NoteColor;
  x: number;
  y: number;
  width: number;
  height: number;
  author: string; // "user" or "claude"
  author_name: string | null; // username of the person who made it
  comment_count: number;
  became_idea_id: number | null;
  became_task_id: number | null;
  became_task_key: string | null;
  became_task_board: string | null; // slug of the board the task is on
  created_at: string;
  updated_at: string;
}

export interface NoteGroup {
  id: number;
  project_id: number;
  title: string;
  color: NoteColor;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Canvas {
  notes: Note[];
  groups: NoteGroup[];
}

export type NotePatch = Partial<Pick<Note, "text" | "color" | "x" | "y" | "width" | "height" | "group_id">>;
export type NoteGroupPatch = Partial<Pick<NoteGroup, "title" | "color" | "x" | "y" | "width" | "height">>;

// --- Scheduled reports (TT-023) ---------------------------------------------------------
export type ReportTab = "overview" | "dates";
export interface ReportFilters {
  period: number;
  board: string | null;
  tag: string | null;
}
export interface ReportScheduleInput {
  name: string;
  frequency: "weekly" | "monthly";
  weekday: number | null; // 1 Monday .. 7 Sunday
  day_of_month: number | null; // 1..28
  hour: number;
  timezone: string;
  tab: ReportTab;
  filters: ReportFilters;
  retention: number;
  webhook_url?: string | null; // only when set or cleared
  active?: boolean;
}
export interface ReportSchedule extends Omit<ReportScheduleInput, "webhook_url"> {
  id: number;
  project_id: number;
  webhook: string | null; // masked: scheme and host only
  active: boolean;
  paused_reason: string | null;
  next_due_at: string;
  owner: string;
}
export interface ReportRun {
  id: number;
  schedule_id: number;
  schedule_name: string;
  tab: ReportTab;
  due_at: string;
  made_at: string;
  status: "ok" | "late" | "failed";
  reason: string | null;
  files: string[];
  webhook_status: string | null;
}
export interface ReportRunDetail extends ReportRun {
  snapshot: { tab: ReportTab; filters: ReportFilters; tz: string; computed_at: string; kpis: Kpis } | null;
}

/** A task row of the ⌘K search (TT-046): what the palette shows, nothing more. */
export interface SearchTask {
  id: number;
  key: string;
  title: string;
  project_id: number;
  project_slug: string;
  project_name: string;
  board_slug: string;
  board_name: string;
  column_name: string;
  priority: Priority;
  blocked: boolean;
  done: boolean;
}

export interface SearchIdea {
  id: number;
  title: string;
  project_id: number;
  project_slug: string;
  project_name: string;
  status: IdeaStatus;
}

export interface SearchResults {
  tasks: SearchTask[];
  ideas: SearchIdea[];
}

/** Whose image it is (TT-071): a task's (description, output, comments) or an idea's. */
export type ImageOwner = { kind: "task" | "idea"; id: number };

/** An uploaded image; `url` is `/api/images/<id>`, readable by whoever can see its owner. */
export type UploadedImage = {
  id: string;
  url: string;
  content_type: string;
  width: number;
  height: number;
  size: number;
};
