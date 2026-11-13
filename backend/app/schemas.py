import uuid
from datetime import date, datetime
from typing import Annotated, Any, ClassVar, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.models import (
    AppRole,
    FieldApplies,
    FieldType,
    IdeaStatus,
    LinkKind,
    MemberRole,
    Priority,
    SessionRelation,
    Source,
)

Color = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")]
Score = Annotated[int, Field(ge=1, le=5)]
ProjectKey = Annotated[str, StringConstraints(pattern=r"^[A-Z][A-Z0-9]{1,9}$")]


def _upper(value):
    return value.strip().upper() if isinstance(value, str) else value


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def clean_urls(urls: list[str]) -> list[str]:
    """Trim, require http(s), and drop repeats while keeping order."""
    seen: dict[str, None] = {}
    for raw in urls:
        url = raw.strip()
        if not url.startswith(("http://", "https://")) or " " in url:
            raise ValueError(f"not a link starting with http:// or https://: {raw!r}")
        seen.setdefault(url)
    return list(seen)


# --- Projects ----------------------------------------------------------------
class ProjectSettings(BaseModel):
    priority_colors: dict[Priority, Color] = {}
    # The Analytics People tab (TT-024); project admins may turn it off for privacy.
    people_metrics: bool = True


class ProjectAccessOut(BaseModel):
    """A project as the Users page manages its access (TT-026): application admins only."""

    id: int
    name: str
    slug: str
    admins: int  # project admins; 0 means nobody but application admins manage it


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    slug: str | None = None
    key: ProjectKey | None = None  # task key prefix; derived from the name when omitted
    description: str = ""
    color: Color = "#ff6b57"
    icon: str = "folder"
    # Optional (TT-026): becomes its first project admin; without one the project has no members.
    first_admin_username: str | None = None

    _key = field_validator("key", mode="before")(_upper)


class ProjectUpdate(BaseModel):
    name: str | None = None
    key: ProjectKey | None = None
    description: str | None = None
    color: Color | None = None
    icon: str | None = None
    archived: bool | None = None
    settings: ProjectSettings | None = None

    _key = field_validator("key", mode="before")(_upper)


class ProjectOut(ORM):
    id: int
    slug: str
    key: str
    name: str
    description: str
    color: str
    icon: str
    archived: bool
    settings: ProjectSettings
    # The caller's role in this project (admin, editor, reviewer, auditor); the UI hides what it forbids.
    my_role: str | None = None
    # The caller's own personal project (TT-041): nobody else ever sees one.
    personal: bool = False


# --- Boards & columns --------------------------------------------------------
class BoardCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    color: Color | None = None
    copy_columns_from: int | None = None  # board id in the same project


class BoardUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    color: Color | None = None


class ColumnRule(BaseModel):
    """One column rule that is on (TT-056): the columns it applies to and its value, if it has one."""

    columns: list[int]
    value: Any = None


class BoardRulesIn(BaseModel):
    rules: dict[str, ColumnRule]  # the whole set; a rule left out is off


class BoardOut(ORM):
    id: int
    project_id: int
    name: str
    slug: str
    position: float
    color: str | None
    rules: dict[str, ColumnRule] = {}  # column rules (TT-056); empty: every rule is off


class OrderIn(BaseModel):
    ids: list[int]


class ColumnCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    wip_limit: int | None = Field(default=None, ge=1)
    is_done: bool = False
    color: Color | None = None


class ColumnUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    wip_limit: int | None = Field(default=None, ge=1)
    is_done: bool | None = None
    color: Color | None = None


class ColumnOut(ORM):
    id: int
    board_id: int
    name: str
    position: float
    wip_limit: int | None
    is_done: bool
    color: str | None


# --- Custom fields, tag colours, views ---------------------------------------
class FieldOption(BaseModel):
    value: str = Field(min_length=1, max_length=60)
    color: Color | None = None


class FieldCreate(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    type: FieldType
    key: str | None = None  # derived from the label when omitted
    options: list[FieldOption] = []  # select fields only
    show_on_card: bool = False
    applies_to: FieldApplies = FieldApplies.tasks  # tasks, ideas or both (TT-070)


class FieldUpdate(BaseModel):
    label: str | None = Field(default=None, min_length=1, max_length=100)
    options: list[FieldOption] | None = None
    show_on_card: bool | None = None
    position: float | None = None
    applies_to: FieldApplies | None = None


class FieldOut(ORM):
    id: int
    project_id: int
    key: str
    label: str
    type: str
    options: list[FieldOption]
    position: float
    show_on_card: bool
    applies_to: str


class TagColorIn(BaseModel):
    color: Color


class TagOut(BaseModel):
    name: str
    color: str | None  # None until a colour is chosen
    count: int  # tasks currently using the tag


class ViewCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    filters: dict[str, Any] = {}


class ViewUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    filters: dict[str, Any] | None = None


class ViewOut(ORM):
    id: int
    board_id: int
    name: str
    filters: dict[str, Any]
    position: float


# --- Milestones --------------------------------------------------------------
class MilestoneIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    target_date: date
    description: str = ""


class MilestoneUpdate(BaseModel):
    name: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
        | None
    ) = None
    target_date: date | None = None
    description: str | None = None


class MilestoneRef(ORM):
    """What a task shows of its milestone."""

    id: int
    name: str
    target_date: date


class MilestoneOut(MilestoneRef):
    project_id: int
    description: str


# --- Tasks -------------------------------------------------------------------
class TaskCreate(BaseModel):
    project_id: int
    board_id: int | None = None  # defaults to the project's first board
    column_id: int | None = None  # defaults to the board's first column
    title: str = Field(min_length=1, max_length=300)
    description: str = ""
    output: str = ""
    pull_requests: list[str] = []
    priority: Priority = Priority.medium
    tags: list[str] = []
    due_date: date | None = None
    start_date: date | None = None  # must not be after due_date
    milestone_id: int | None = None  # project admins only
    source: Source = Source.ui
    fields: dict[str, Any] = {}
    idea_id: int | None = None
    parent_id: int | None = None  # makes this a subtask
    assignee_id: int | None = None  # someone who may write on the board (TT-041)

    _urls = field_validator("pull_requests")(clean_urls)


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    output: str | None = None
    pull_requests: list[str] | None = None  # replaces the whole list
    priority: Priority | None = None
    tags: list[str] | None = None
    due_date: date | None = None
    start_date: date | None = None  # null clears it
    milestone_id: int | None = None  # null clears it; project admins only
    parent_id: int | None = None  # a task id makes it a subtask; null makes it a normal task
    assignee_id: int | None = None  # null unassigns; only someone who may write on the board
    # Merged into the existing values; a null value clears that field.
    fields: dict[str, Any] | None = None

    @field_validator("pull_requests")
    @classmethod
    def _urls(cls, value: list[str] | None) -> list[str] | None:
        return None if value is None else clean_urls(value)


class TaskMove(BaseModel):
    column_id: int  # may be on another board of the same project
    after_id: int | None = None  # task that ends up directly above
    before_id: int | None = None  # task that ends up directly below


class TaskOut(ORM):
    id: int
    number: int  # per project: 3 in TT-003
    key: str  # "TT-003", what people and Claude use to refer to the task
    project_id: int
    column_id: int
    title: str
    description: str
    output: str
    pull_requests: list[str]
    priority: str
    tags: list[str]
    position: float
    due_date: date | None
    start_date: date | None
    milestone_id: int | None
    milestone: MilestoneRef | None
    source: str
    fields: dict[str, Any]
    idea_id: int | None
    parent_id: int | None
    subtask_count: int = 0
    subtasks_done: int = 0  # of those, how many sit in a done column
    parent_key: str | None = None  # "TT-003" on a subtask, so its card can say whose it is
    link_count: int = 0
    blocked: bool = False  # an unfinished task blocks this one
    assignee_id: int | None = None
    assignee: str | None = None  # the assignee's username (TT-041)
    assignee_access: bool = True  # False once the assignee can no longer see the task
    # The columns of its board this task may not enter now, for the viewer, and why (TT-056).
    refused: dict[int, list[str]] = {}
    created_at: datetime
    updated_at: datetime


class LinkCreate(BaseModel):
    other_id: int
    kind: LinkKind  # how *this* task relates to the other one


class TaskRef(BaseModel):
    id: int
    key: str
    title: str
    column_name: str
    board_name: str
    board_slug: str
    is_done: bool


class TaskLinkOut(BaseModel):
    id: int
    kind: LinkKind  # seen from the task the links were requested for
    label: str  # e.g. "is blocked by"
    other: TaskRef


class ActivityOut(BaseModel):
    id: int
    action: str  # created, updated, moved, linked, unlinked, pull_request_added
    actor: str  # "user" or "claude": the channel
    actor_name: str | None = None  # who; None for entries made before accounts existed
    summary: str  # readable sentence, e.g. "Moved from Todo to Done"
    created_at: datetime


class SubtaskOut(TaskOut):
    """A subtask with everything a card shows, plus where it sits (it may be on another board)."""

    column_name: str
    board_name: str
    board_slug: str
    is_done: bool


class CommentCreate(BaseModel):
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ImageOut(BaseModel):
    """An uploaded image (TT-071): `url` is `/api/images/<id hex>`, readable by whoever can see
    its task or idea."""

    id: uuid.UUID
    url: str
    content_type: str
    width: int
    height: int
    size: int


class CommentOut(ORM):
    id: int
    task_id: int | None  # a comment belongs to a task or to a canvas note
    note_id: int | None = None
    author: str  # "user" or "claude"
    body: str
    created_at: datetime


class ColumnWithTasks(ColumnOut):
    tasks: list[TaskOut]


class BoardViewOut(BaseModel):
    """Everything the board screen needs, in one request."""

    project: ProjectOut
    boards: list[BoardOut]
    board: BoardOut
    columns: list[ColumnWithTasks]
    views: list[ViewOut]
    fields: list[FieldOut]
    tags: list[TagOut]


# --- My work (TT-041) --------------------------------------------------------
class MyBoardOut(BaseModel):
    """A board that holds some of my work, with what a card needs to be moved there."""

    id: int
    slug: str
    name: str
    project_id: int
    project_slug: str
    project_name: str
    project_color: str
    personal: bool
    can_write: bool  # may I move cards there (editor or admin on this board)
    columns: list[ColumnOut]


class MyWorkOut(BaseModel):
    personal: ProjectOut  # my personal project, made on first use
    boards: list[MyBoardOut]
    tasks: list[TaskOut]


# --- Search (TT-046) ---------------------------------------------------------
class SearchTask(BaseModel):
    """What a palette row shows for a task."""

    id: int
    key: str
    title: str
    project_id: int
    project_slug: str
    project_name: str
    board_slug: str
    board_name: str
    column_name: str
    priority: str
    blocked: bool
    done: bool


class SearchIdea(BaseModel):
    id: int
    title: str
    project_id: int
    project_slug: str
    project_name: str
    status: str


class SearchOut(BaseModel):
    tasks: list[SearchTask]
    ideas: list[SearchIdea]


# --- Ideas -------------------------------------------------------------------
class IdeaCreate(BaseModel):
    project_id: int
    title: str = Field(min_length=1, max_length=300)
    body: str = ""
    problem: str = ""
    outcome: str = ""
    impact: Score | None = None
    effort: Score | None = None
    links: list[str] = []
    tags: list[str] = []
    # Omitted: the creator (TT-047); null: nobody; else a member of the project.
    inventor_id: int | None = None
    fields: dict[str, Any] = {}  # custom field values by key (TT-070)


class IdeaUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    body: str | None = None
    problem: str | None = None
    outcome: str | None = None
    impact: Score | None = None
    effort: Score | None = None
    links: list[str] | None = None
    tags: list[str] | None = None
    status: IdeaStatus | None = None
    inventor_id: int | None = None  # null clears; only a member of the project (TT-047)
    fields: dict[str, Any] | None = None  # merged; a null value clears that key (TT-070)


class IdeaTaskRef(BaseModel):
    id: int
    key: str
    title: str
    board_slug: str
    board_name: str
    column_name: str
    done: bool  # in a done column


class IdeaOut(ORM):
    id: int
    project_id: int
    title: str
    body: str
    problem: str
    outcome: str
    impact: int | None
    effort: int | None
    links: list[str]
    tags: list[str]
    status: str
    fields: dict[str, Any] = {}
    created_at: datetime
    task_count: int = 0
    inventor_id: int | None = None
    inventor: str | None = None  # the inventor's username (TT-047)
    inventor_access: bool = True  # False once the inventor can no longer see the project
    # The tasks it was turned into, and how many sit in a done column (TT-058).
    tasks: list[IdeaTaskRef] = []
    tasks_done: int = 0


class IdeaDetail(IdeaOut):
    pass


class IdeaCountsOut(BaseModel):
    """Ideas per status within the caller's access (TT-058); `done` counts promoted ideas whose
    tasks are all in done columns."""

    new: int = 0
    exploring: int = 0
    promoted: int = 0
    discarded: int = 0
    open: int = 0
    all: int = 0
    done: int = 0


class IdeaPromote(BaseModel):
    board_id: int | None = None  # defaults to the project's first board
    column_id: int | None = None  # defaults to the board's first column
    titles: list[str] | None = None  # None → one task; several → one task per title


# --- Claude sessions ---------------------------------------------------------
class SessionStart(BaseModel):
    external_session_id: str = Field(min_length=1, max_length=100)  # Claude Code's session id
    project_id: int | None = None
    title: str = ""
    cwd: str | None = Field(default=None, max_length=500)
    git_branch: str | None = Field(default=None, max_length=200)
    model: str | None = Field(default=None, max_length=100)
    web_session_id: str | None = Field(default=None, max_length=100)  # claude.ai session, if any
    transcript_path: str | None = Field(
        default=None, max_length=1000
    )  # the path, never the content
    git_commit: str | None = Field(default=None, max_length=64)
    claude_code_version: str | None = Field(default=None, max_length=50)
    start_source: str | None = Field(default=None, max_length=20)  # startup, resume, clear, ...
    # A background agent (TT-027): the external id of the session that started it, and its type.
    parent_session_id: str | None = Field(default=None, max_length=100)
    agent_type: str | None = Field(default=None, max_length=100)


class SessionNote(BaseModel):
    text: str = Field(min_length=1)


class SessionEnd(BaseModel):
    summary: str = ""
    reason: str | None = Field(default=None, max_length=40)  # Claude Code's end reason
    # Where the work ended, when the hook knows (an agent that worked in a worktree, TT-027).
    cwd: str | None = Field(default=None, max_length=500)
    git_branch: str | None = Field(default=None, max_length=200)
    git_commit: str | None = Field(default=None, max_length=64)
    transcript_path: str | None = Field(default=None, max_length=1000)  # the path only


class SessionLink(BaseModel):
    task_id: int
    relation: SessionRelation = SessionRelation.worked_on


class SessionOut(ORM):
    id: int
    external_session_id: str
    project_id: int | None
    title: str
    summary: str
    notes: list[dict]
    cwd: str | None
    git_branch: str | None
    model: str | None
    started_at: datetime
    ended_at: datetime | None
    user_id: int | None
    web_session_id: str | None
    transcript_path: str | None
    git_commit: str | None
    claude_code_version: str | None
    start_source: str | None
    end_reason: str | None
    last_active_at: datetime | None
    parent_id: int | None  # the session that started this background agent (TT-027)
    agent_type: str | None
    status: Literal["open", "ended", "not_closed"]  # set by services.sessions.annotate


class TaskSessionOut(BaseModel):
    """A session that touched a task, as the task dialog lists it."""

    id: int
    external_session_id: str
    title: str
    relation: SessionRelation
    status: Literal["open", "ended", "not_closed"]
    started_at: datetime


class SessionDetail(SessionOut):
    tasks: list[dict]  # [{task_id, title, relation}]


# --- Sign-in -----------------------------------------------------------------------------
class SignInIn(BaseModel):
    username: str = Field(max_length=100)
    password: str = Field(max_length=300)


class SignInOut(BaseModel):
    state: Literal["totp_required", "enrol_required"]


class CodeIn(BaseModel):
    code: str | None = Field(default=None, max_length=20)
    recovery_code: str | None = Field(default=None, max_length=60)


class EnrolStartOut(BaseModel):
    otpauth_uri: str
    qr_svg: str


class MeOut(BaseModel):
    id: int
    username: str
    display_name: str
    app_role: str
    must_change_password: bool
    csrf_token: str
    session_expires_at: datetime  # fixed at sign-in; the app warns before it (TT-053)


class EnrolConfirmOut(MeOut):
    recovery_codes: list[str]


class PreferencesIn(BaseModel):
    """A change to the caller's own preferences (TT-040); omitted keys stay as they are."""

    model_config = ConfigDict(extra="forbid")
    theme: str = ""
    mode: str = ""


class PreferencesOut(BaseModel):
    theme: str
    mode: str


# --- Notifications (TT-059) ---------------------------------------------------------------
class NotificationTask(BaseModel):
    """The task a notification is about, only while the recipient can see it."""

    id: int
    key: str
    title: str
    project_slug: str
    board_slug: str


class NotificationOut(BaseModel):
    id: int
    kind: str  # "mention"
    actor: str  # "user" or "claude"
    actor_username: str | None
    created_at: datetime
    read_at: datetime | None
    access: bool  # False: "a task you can no longer see" (task and comment left out)
    task: NotificationTask | None
    comment_id: int | None


class NotificationsOut(BaseModel):
    items: list[NotificationOut]
    unread: int  # all of the person's unread notifications, not only this page's


# --- Home (TT-064) ------------------------------------------------------------------------
class HomeTask(BaseModel):
    """A task as Home links to it: on its own board, with `?task=`."""

    id: int
    key: str
    title: str
    due_date: date | None
    project_slug: str
    board_slug: str


class HomeHighlights(BaseModel):
    """My open tasks that need a look, on the caller's local day (D11)."""

    overdue: list[HomeTask]
    due_today: list[HomeTask]
    due_week: list[HomeTask]  # after today, up to 7 days ahead
    in_progress: list[HomeTask]  # outside the board's first column
    blocked: list[HomeTask]  # an open task blocks it
    blocking: list[HomeTask]  # it blocks an open task


class HomeKpis(BaseModel):
    """Analytics' own numbers with its default filters; project admins only (TT-036)."""

    period: int
    throughput: int
    overdue: int
    wip: int
    wip_over_limit: int  # columns over their WIP limit


class HomeProject(BaseModel):
    id: int
    slug: str
    key: str
    name: str
    color: str
    my_role: str
    board_slug: str | None  # its first board
    open_tasks: int
    assigned_to_me: int  # open ones
    last_seen: datetime | None  # my last visit (a board of it opened in the app)
    changed: int | None  # task changes by others since then; None: never visited
    kpis: HomeKpis | None


class HomeChange(BaseModel):
    id: int
    action: str
    actor: str
    actor_name: str | None
    summary: str
    created_at: datetime
    task: HomeTask


class HomeDone(BaseModel):
    """One of my tasks and its first done entry (TT-065)."""

    task: HomeTask
    at: datetime


class HomeWeek(BaseModel):
    week: date  # its Monday, on the caller's time zone
    tasks: list[HomeDone]  # the count is this list's length


class HomeLead(BaseModel):
    """Analytics' lead time over my tasks first done in the period."""

    median_days: float | None
    p85_days: float | None
    tasks: list[HomeDone]


class HomeNumbers(BaseModel):
    """My numbers (TT-065): only my own, never compared with anyone's (TT-024)."""

    period: int  # days, for the lead time and the ideas
    weeks: list[HomeWeek]  # this week and the 4 before it, oldest first
    lead: HomeLead
    ideas: list[IdeaOut]  # I invented them; promoted in the period


class HomeSession(BaseModel):
    """One of my open Claude sessions, with its open background agents."""

    id: int
    title: str
    project_slug: str | None
    project_name: str | None
    git_branch: str | None
    agent_type: str | None
    started_at: datetime
    agents: list["HomeSession"] = []


class HomeIdeasClaude(BaseModel):
    ideas: list[IdeaOut]  # my open ideas, newest first, at most 5
    open_ideas: int  # all of them
    sessions: list[HomeSession]  # at most 5, newest first


class HomeOut(BaseModel):
    highlights: HomeHighlights
    projects: list[HomeProject]
    changes: list[HomeChange]
    mentions: list[NotificationOut]
    numbers: HomeNumbers
    ideas_and_claude: HomeIdeasClaude


class NotificationsRead(BaseModel):
    """Mark some (`ids`) or all of the caller's notifications read."""

    model_config = ConfigDict(extra="forbid")
    ids: list[int] = []
    all: bool = False

    @model_validator(mode="after")
    def _something(self):
        if not self.ids and not self.all:
            raise ValueError("give the ids to mark read, or all: true")
        return self


class UnreadOut(BaseModel):
    unread: int


# --- Users --------------------------------------------------------------------------------
Username = Annotated[str, StringConstraints(min_length=3, max_length=40, strip_whitespace=True)]


class UserCreate(BaseModel):
    username: Username
    password: str = Field(max_length=300)
    app_role: AppRole = AppRole.user
    display_name: str = Field(default="", max_length=100)


class UserUpdate(BaseModel):
    app_role: AppRole | None = None
    disabled: bool | None = None


class PasswordReset(BaseModel):
    password: str = Field(max_length=300)


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=300)
    new_password: str = Field(max_length=300)


class UserProject(BaseModel):
    """One project a user belongs to, as the Users page shows it."""

    project_id: int
    name: str
    role: MemberRole


class UserOut(BaseModel):
    id: int
    username: str
    display_name: str
    app_role: AppRole
    must_change_password: bool
    disabled: bool
    locked: bool
    mfa_enrolled: bool
    created_at: datetime
    removed: bool  # disabled and a member of no project (TT-012: disable, then remove)
    projects: list[UserProject]  # every project the person is in (TT-026)


# --- Members ------------------------------------------------------------------------------


class CandidateOut(BaseModel):
    """An active person who can be added to a project (the Members picker)."""

    id: int
    username: str
    display_name: str


class BoardRole(BaseModel):
    board_id: int
    role: str


class MemberOut(BaseModel):
    user_id: int
    username: str
    role: str
    boards: list[BoardRole] = []  # roles of their own on single boards


class MemberAdd(BaseModel):
    username: str = Field(max_length=100)
    role: MemberRole = MemberRole.editor


class MemberUpdate(BaseModel):
    role: MemberRole


class BoardMemberSet(BaseModel):
    role: str  # editor, reviewer or auditor (checked by the service: admin is a 422)


# --- Personal API tokens ------------------------------------------------------------------
class TokenCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    expires_at: datetime | None = None


class TokenOut(ORM):
    id: int
    name: str
    token_prefix: str  # the first characters, to tell tokens apart; never enough to use one
    created_at: datetime
    expires_at: datetime | None
    last_used_at: datetime | None
    revoked_at: datetime | None


class TokenCreated(TokenOut):
    token: str  # the whole value, shown only in this response


# --- Audit trail --------------------------------------------------------------------------
class ProjectActivityOut(BaseModel):
    id: int
    entity_type: str
    entity_id: int
    action: str
    actor: str  # "user" or "claude": the channel
    actor_name: str | None = None  # who; None for rows made before accounts existed
    summary: str
    created_at: datetime


class SecurityEventOut(BaseModel):
    id: int
    action: str
    actor_name: str | None = None
    actor: str
    summary: str
    created_at: datetime


# --- Analytics (TT-009) -------------------------------------------------------------------
class WeekCount(BaseModel):
    week: str  # the Monday of the week, local date
    count: int


class ThroughputOut(BaseModel):
    total: int
    weeks: list[WeekCount]


class CreatedCompletedWeek(BaseModel):
    week: str
    created: int
    completed: int
    net: int


class CreatedCompletedOut(BaseModel):
    weeks: list[CreatedCompletedWeek]


class DurationOut(BaseModel):
    median_days: float | None
    p85_days: float | None
    count: int  # tasks in the sample


class WipColumn(BaseModel):
    column_id: int
    name: str
    board_id: int
    board_name: str
    count: int
    wip_limit: int | None
    over_limit: bool


class WipOut(BaseModel):
    total: int  # open tasks in the columns listed
    over_limit_count: int  # how many columns are over their limit
    columns: list[WipColumn]


class AgedTask(BaseModel):
    task_id: int
    key: str
    title: str
    age_days: float


class BlockedOut(BaseModel):
    count: int
    tasks: list[AgedTask]


class OverdueTask(BaseModel):
    task_id: int
    key: str
    title: str
    due_date: date
    days_overdue: int


class OverdueOut(BaseModel):
    count: int
    tasks: list[OverdueTask]  # at most 10, oldest due first


class OldestOpenOut(BaseModel):
    tasks: list[AgedTask]  # at most 10


class ClaudeShareTotals(BaseModel):
    created_claude: int
    created_user: int
    created_share: float | None  # percent of the tasks created; None when there are none
    activity_claude: int
    activity_user: int
    activity_share: float | None


class ClaudeShareWeek(ClaudeShareTotals):
    week: str


class ClaudeShareOut(BaseModel):
    weeks: list[ClaudeShareWeek]
    totals: ClaudeShareTotals


class IdeasFunnelOut(BaseModel):
    new: int
    exploring: int
    promoted: int
    discarded: int
    tasks_from_ideas: int


class CompletionOut(BaseModel):
    rate: float | None  # done entries ÷ tasks created × 100; None when none were created
    done: int
    created: int


class GroupCount(BaseModel):
    key: str  # what the drill-down takes as `group`: board:<slug>, tag:<name> (tag: = none), priority:<p>
    label: str
    count: int


class DoneByOut(BaseModel):
    board: list[GroupCount]
    tag: list[GroupCount]
    priority: list[GroupCount]


class LeadWeek(BaseModel):
    week: str
    median_days: float | None
    p85_days: float | None
    count: int


class OnTimeOut(BaseModel):
    on_time: int  # first done in the period on or before the due date (local date)
    late: int
    no_due_date: int


class PlannedOut(BaseModel):
    count: int  # tasks first done in the period with a start and a due date
    median_planned_days: float | None
    median_actual_days: float | None
    longer: int  # took longer than planned


class DatesOut(BaseModel):
    due_soon_7: int  # open, due today .. today + 6
    due_soon_14: int  # open, due today .. today + 13
    overdue_age: list[GroupCount]  # keys 1-7, 8-30, 31+ (days late)
    no_due: int  # open tasks without a due date
    open_total: int
    no_due_share: float | None  # percent of open tasks; None when nothing is open
    planned: PlannedOut


class MilestoneProgressOut(BaseModel):
    milestone_id: int
    name: str
    target_date: date
    done: int  # its tasks in a done column now (board and tag filters apply, the period does not)
    total: int
    at_risk: bool  # tasks still open and the target is within 7 days or past


class BoardRowOut(BaseModel):
    """One board in the board comparison (TT-020); every count is the length of a drill-down."""

    board_id: int
    name: str
    slug: str
    open: int
    done: int  # done entries in the period
    in_progress: int  # open tasks outside the board's first and done columns
    wip_limit: int | None  # sum of those columns' limits; None when none has one
    columns_over_limit: int
    blocked: int
    overdue: int
    lead_median_days: float | None
    lead_count: int
    sent_back: int  # backward moves in the period (TT-018)
    rework_rate: float | None  # tasks sent back ÷ tasks done, %


class SubtasksOut(BaseModel):
    """Parents and their subtasks now (TT-020); the period does not apply."""

    parents: int  # tasks passing the filters that have subtasks
    fully_done: int  # of those, all subtasks in done columns
    share: float | None  # fully_done ÷ parents, %; None without parents
    ready_to_close: int  # fully done, but the parent itself is still open


class ForecastOut(BaseModel):
    """When the open tasks of a target are likely done (TT-021). Dates are null when there is too
    little history, nothing left, or the percentile lies beyond the two-year horizon."""

    target: str  # "open" (under the board and tag filters) or "milestone:<id>"
    remaining: int
    enough_history: bool
    history_start: date
    history_end: date
    history: list[int]  # tasks first done on each day, oldest first (42 days)
    history_done: int
    p50: date | None = None
    p85: date | None = None
    p95: date | None = None
    beyond_horizon: bool = False
    by: date | None = None
    by_count: int | None = None  # done by the end of `by` in at least 85 % of runs
    runs: int = 0


class MilestoneForecastOut(BaseModel):
    milestone_id: int
    name: str
    target_date: date
    remaining: int  # open tasks of the milestone on any board
    enough_history: bool
    p85: date | None = None
    beyond_horizon: bool = False
    late: bool | None = None  # the 85 % date is after the target; null without a forecast


class KpisOut(BaseModel):
    project_id: int
    period: int
    board: str | None
    tag: str | None
    tz: str
    window_start: datetime  # UTC
    window_end: datetime  # UTC
    throughput: ThroughputOut
    lead_time: DurationOut
    cycle_time: DurationOut
    wip: WipOut
    blocked: BlockedOut
    overdue: OverdueOut
    oldest_open: OldestOpenOut
    created_vs_completed: CreatedCompletedOut
    claude_share: ClaudeShareOut
    ideas_funnel: IdeasFunnelOut
    completion: CompletionOut
    done_by: DoneByOut
    lead_trend: list[LeadWeek]
    on_time: OnTimeOut
    dates: DatesOut
    milestones: list[MilestoneProgressOut]  # by target date
    boards: list[BoardRowOut] = []  # board comparison; empty when a board filter is set (TT-020)
    subtasks: SubtasksOut | None = None  # subtask progress (TT-020)


class DrillRow(BaseModel):
    """One task behind a KPI number, and the moment that puts it there."""

    task_id: int
    key: str
    title: str
    board_name: str
    board_slug: str
    column_name: str  # "deleted column" when the move went to a column that no longer exists
    at: datetime
    days: float | None = None  # days late, overdue, actual minus planned, or in a column (TT-018)
    from_column: str | None = None  # sent back: the column it left (TT-018)
    to_column: str | None = None  # sent back: the column it went to
    blocked_days: float | None = None  # TT-019: days blocked, or the longest current block


# --- Flow (TT-018) -------------------------------------------------------------
class ColumnTime(BaseModel):
    """Days the tasks done in the period spent in one column, and who waits there now."""

    column_id: int
    name: str  # "deleted column" for a column that no longer exists
    board_id: int | None
    board_name: str | None
    is_done: bool
    median_days: float | None
    p85_days: float | None
    count: int  # tasks of the sample that spent time here
    waiting: int  # open tasks in this column now


class SentBackOut(BaseModel):
    tasks: int  # tasks moved back at least once in the period
    moves: int  # every backward move (the drill lists these)
    done: int  # tasks with a done entry in the period
    rate: float | None  # tasks ÷ done, in %; None without done tasks


class FlowColumn(BaseModel):
    column_id: int
    name: str
    board_name: str
    is_done: bool


class FlowPoint(BaseModel):
    day: date  # tasks per column at the end of this local day (or now, for today)
    counts: list[int]  # in the order of CumulativeFlowOut.columns


class CumulativeFlowOut(BaseModel):
    columns: list[FlowColumn]  # done columns first, so they stack at the bottom
    points: list[FlowPoint]  # daily up to 90 days, weekly (Sundays, then today) for 180 and 365


class ScatterPoint(BaseModel):
    task_id: int
    key: str
    title: str
    board_slug: str  # where the dot's task dialog opens
    done_at: datetime
    days: float


class ScatterOut(BaseModel):
    points: list[ScatterPoint]  # exactly the cycle_time drill
    median_days: float | None
    p85_days: float | None


class PersonRow(BaseModel):
    """One person's numbers on the People tab (TT-024); `person` is a user id or "claude"."""

    person: str
    username: str
    display_name: str
    status: str  # active, disabled or removed
    is_claude: bool
    done: int
    created: int
    commented: int
    reviews_passed: int | None  # None: no review column
    reviews_sent_back: int | None
    lead_median_days: float | None
    cycle_median_days: float | None
    open_created: int
    via_claude: int  # their figures made through Claude (counted on Claude's row)


class PeopleOut(BaseModel):
    project_id: int
    period: int
    board: str | None
    tag: str | None
    tz: str
    window_start: datetime
    window_end: datetime
    review_column_id: int | None  # the picked one; None: every column named Review
    has_review_column: bool
    columns: list["ColumnChoice"]  # what the review column picker offers
    rows: list[PersonRow]


class ColumnChoice(BaseModel):
    column_id: int
    name: str
    board_name: str


class FlowOut(BaseModel):
    project_id: int
    period: int
    board: str | None
    tag: str | None
    tz: str
    window_start: datetime
    window_end: datetime
    columns: list[ColumnTime]
    review_column_id: int | None  # picked on the page, else the column named Review
    review_column_name: str | None
    reviewed: DurationOut | None  # None when there is no review column
    sent_back: SentBackOut
    cumulative_flow: CumulativeFlowOut
    cycle_scatter: ScatterOut
    age: list[GroupCount]  # open tasks by days since creation: 0-7, 8-30, 31-90, 90+
    open_total: int


class TopBlocker(BaseModel):
    """An open task that blocks open tasks now (TT-019)."""

    task_id: int
    key: str
    title: str
    board_name: str
    board_slug: str
    blocks: int  # open tasks it blocks that pass the filters
    longest_days: float  # the longest current block it causes


class BlockersOut(BaseModel):
    """The Blockers tab: time spent blocked, blocked per week, top blockers (TT-019)."""

    sample: int  # tasks first done in the period
    blocked_count: int  # of those, the ones blocked at some point
    median_blocked_days: float | None
    share_blocked: float | None  # percent of the sample
    weeks: list[WeekCount]  # open tasks blocked at the end of each week
    top: list[TopBlocker]  # the first 20
    top_total: int


# --- Scheduled reports (TT-023) ---------------------------------------------------
class ReportFilters(BaseModel):
    period: int = 30
    board: str | None = None
    tag: str | None = None


class ReportScheduleIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    frequency: Literal["weekly", "monthly"]
    weekday: int | None = Field(default=None, ge=1, le=7)  # weekly: 1 Monday .. 7 Sunday
    day_of_month: int | None = Field(default=None, ge=1, le=28)  # monthly
    hour: int = Field(ge=0, le=23)
    timezone: str = Field(min_length=1, max_length=64)
    tab: str
    filters: ReportFilters = ReportFilters()
    retention: int = Field(default=12, ge=1, le=52)
    active: bool = True
    webhook_url: str | None = Field(default=None, max_length=2000)  # https only; stored encrypted


class ReportScheduleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    frequency: Literal["weekly", "monthly"] | None = None
    weekday: int | None = Field(default=None, ge=1, le=7)
    day_of_month: int | None = Field(default=None, ge=1, le=28)
    hour: int | None = Field(default=None, ge=0, le=23)
    timezone: str | None = Field(default=None, min_length=1, max_length=64)
    tab: str | None = None
    filters: ReportFilters | None = None
    retention: int | None = Field(default=None, ge=1, le=52)
    active: bool | None = None
    webhook_url: str | None = Field(default=None, max_length=2000)  # null clears it


class ReportScheduleOut(BaseModel):
    id: int
    project_id: int
    name: str
    frequency: str
    weekday: int | None
    day_of_month: int | None
    hour: int
    timezone: str
    tab: str
    filters: ReportFilters
    retention: int
    webhook: str | None  # masked: scheme and host only
    active: bool
    paused_reason: str | None
    next_due_at: datetime
    owner: str  # username of the person the runs act as


class ReportRunOut(BaseModel):
    id: int
    schedule_id: int
    schedule_name: str
    tab: str
    due_at: datetime
    made_at: datetime
    status: str  # ok, late or failed
    reason: str | None
    files: list[str]
    webhook_status: str | None


class ReportRunDetail(ReportRunOut):
    snapshot: dict[str, Any] | None  # tab, filters, computed_at and the KPI numbers


# --- Roadmap -----------------------------------------------------------------
class RoadmapLaneBoard(BaseModel):
    slug: str
    name: str
    color: str | None = None


class RoadmapBar(BaseModel):
    """One dated task: drawn from `start` to `end` (both days included) in the row `row`."""

    task: TaskRef
    priority: str
    start: date  # start date, else creation date; never after `end`
    end: date  # the due date
    row: int  # position in the lane; a subtask follows its parent
    done: bool
    overdue: bool  # open and due before today
    conflict: bool  # a blocker is due after this task starts
    parent_id: int | None = None
    milestone_id: int | None = None
    status_color: str | None = None  # the column's own colour; the page picks one when unset
    status_rank: int = 0  # the column's place on its board, 0 = first


class RoadmapLane(BaseModel):
    board: RoadmapLaneBoard
    rows: list[RoadmapBar]


class RoadmapDependency(BaseModel):
    from_id: int  # the blocking task
    to_id: int  # the task it blocks
    conflict: bool


class RoadmapUnscheduled(BaseModel):
    task: TaskRef
    priority: str
    start_date: date | None = None


class RoadmapIdea(ORM):
    id: int
    project_id: int
    title: str
    impact: int | None
    effort: int | None
    status: str
    tags: list[str]


class RoadmapMilestone(MilestoneOut):
    done: int  # tasks in a done column
    total: int
    late: bool  # target date passed and a task is still open


class RoadmapWindow(BaseModel):
    start: date
    end: date


class RoadmapOut(BaseModel):
    today: date  # the server's UTC date: one clock for the today line, overdue and creation dates
    window: RoadmapWindow
    lanes: list[RoadmapLane]
    dependencies: list[RoadmapDependency]
    unscheduled: list[RoadmapUnscheduled]
    later: list[RoadmapIdea]
    milestones: list[RoadmapMilestone]


# --- Canvas (notes and groups) ---------------------------------------------------
NoteColor = Literal["yellow", "blue", "green", "pink", "grey"]
Coordinate = Annotated[float, Field(ge=-100000, le=100000, allow_inf_nan=False)]
NoteText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
NoteWidth = Annotated[int, Field(ge=120, le=480)]
NoteHeight = Annotated[int, Field(ge=80, le=400)]
GroupTitle = Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)]
GroupWidth = Annotated[int, Field(ge=160, le=2000)]
GroupHeight = Annotated[int, Field(ge=120, le=2000)]


class _NoNulls(BaseModel):
    """A patch may leave a field out, but not send null for it (except where `nullable`)."""

    NULLABLE: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="after")
    def _no_nulls(self):
        for name in self.model_fields_set:
            if getattr(self, name) is None and name not in self.__class__.NULLABLE:
                raise ValueError(f"{name} cannot be null")
        return self


class NoteCreate(BaseModel):
    text: NoteText
    color: NoteColor = "yellow"
    x: Coordinate = 0
    y: Coordinate = 0
    width: NoteWidth = 200
    height: NoteHeight = 140
    group_id: int | None = None


class NotePatch(_NoNulls):
    NULLABLE: ClassVar[frozenset[str]] = frozenset({"group_id"})
    text: NoteText | None = None
    color: NoteColor | None = None
    x: Coordinate | None = None
    y: Coordinate | None = None
    width: NoteWidth | None = None
    height: NoteHeight | None = None
    group_id: int | None = None


class NoteOut(ORM):
    id: int
    project_id: int
    group_id: int | None
    text: str
    color: str
    x: float
    y: float
    width: int
    height: int
    author: str  # "user" or "claude" (the way it was made)
    author_name: str | None  # username of the person who made it (for Claude: whose token)
    comment_count: int
    became_idea_id: int | None
    became_task_id: int | None
    became_task_key: str | None
    became_task_board: str | None  # slug of the board the task is on
    created_at: datetime
    updated_at: datetime


class NoteGroupCreate(BaseModel):
    title: GroupTitle = ""
    color: NoteColor = "grey"
    x: Coordinate = 0
    y: Coordinate = 0
    width: GroupWidth = 360
    height: GroupHeight = 280


class NoteGroupPatch(_NoNulls):
    NULLABLE: ClassVar[frozenset[str]] = frozenset()
    title: GroupTitle | None = None
    color: NoteColor | None = None
    x: Coordinate | None = None
    y: Coordinate | None = None
    width: GroupWidth | None = None
    height: GroupHeight | None = None


class NoteGroupOut(ORM):
    id: int
    project_id: int
    title: str
    color: str
    x: float
    y: float
    width: int
    height: int


class CanvasOut(BaseModel):
    notes: list[NoteOut]
    groups: list[NoteGroupOut]


class ConvertIdeaIn(BaseModel):
    title: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
        | None
    ) = None
    problem: str | None = None


class ConvertTaskIn(BaseModel):
    board: int | str  # board id or slug
    column: int | str | None = None
    title: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
        | None
    ) = None
