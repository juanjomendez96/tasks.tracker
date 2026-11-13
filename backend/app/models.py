import uuid
from datetime import date, datetime
from enum import StrEnum
from typing import ClassVar

from sqlalchemy import (
    DDL,
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    event,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

# What task search looks in (TT-046): the expression of the GIN index ix_tasks_search, written
# the way Postgres prints it back, so that `alembic check` sees no difference. It is
# to_tsvector('simple', title || ' ' || description || ' ' || output), as `tasks.search_vector()`.
TASK_SEARCH_SQL = (
    "to_tsvector('simple'::regconfig, "
    "(((title::text || ' '::text) || description) || ' '::text) || output)"
)


class Priority(StrEnum):
    low = "low"
    medium = "medium"
    high = "high"
    urgent = "urgent"


class Source(StrEnum):
    ui = "ui"
    mcp = "mcp"
    api = "api"


class IdeaStatus(StrEnum):
    new = "new"
    exploring = "exploring"
    promoted = "promoted"
    discarded = "discarded"


class FieldType(StrEnum):
    text = "text"
    number = "number"
    select = "select"
    date = "date"
    checkbox = "checkbox"
    url = "url"


class FieldApplies(StrEnum):
    """What a custom field definition is for (TT-070)."""

    tasks = "tasks"
    ideas = "ideas"
    both = "both"


class LinkType(StrEnum):
    """Canonical stored link types; the target side reads the inverse (see services/links.py)."""

    relates_to = "relates_to"
    blocks = "blocks"
    causes = "causes"
    duplicates = "duplicates"
    follows_up = "follows_up"


class LinkKind(StrEnum):
    """A link as seen from one task: the API speaks in these, storage in LinkType."""

    relates_to = "relates_to"
    blocks = "blocks"
    blocked_by = "blocked_by"
    causes = "causes"
    caused_by = "caused_by"
    duplicates = "duplicates"
    duplicated_by = "duplicated_by"
    follows_up = "follows_up"
    followed_up_by = "followed_up_by"


class SessionRelation(StrEnum):
    created = "created"
    worked_on = "worked_on"
    completed = "completed"


class AppRole(StrEnum):
    """What a person may do in the application as a whole (one per user)."""

    admin = "admin"
    user = "user"
    auditor = "auditor"


class MemberRole(StrEnum):
    """What a member may do in one project (or, as an override, on one board)."""

    admin = "admin"
    editor = "editor"
    reviewer = "reviewer"
    auditor = "auditor"


class TimestampMixin:
    # Fetch server-generated values (updated_at) via RETURNING instead of lazy-loading them,
    # which would raise MissingGreenlet when serialising responses.
    __mapper_args__: ClassVar[dict] = {"eager_defaults": True}

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Project(TimestampMixin, Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    # Short prefix of the task keys ("TT" in TT-001); unique across projects.
    key: Mapped[str] = mapped_column(String(10), unique=True)
    # Highest task number handed out so far. Numbers are never reused after a task is deleted.
    task_counter: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    color: Mapped[str] = mapped_column(String(20), default="#ff6b57")
    icon: Mapped[str] = mapped_column(String(40), default="folder")
    archived: Mapped[bool] = mapped_column(Boolean, default=False)
    # e.g. {"priority_colors": {"urgent": "#e5483a"}}
    settings: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")
    # Set on a person's personal project (TT-041, ADR-0012): only that person can see it.
    personal_owner_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True, unique=True
    )

    @property
    def personal(self) -> bool:
        return self.personal_owner_id is not None

    # Not a column: set by services.projects.annotate_roles() for the person asking.
    my_role = None  # str | None

    boards: Mapped[list["Board"]] = relationship(
        back_populates="project", order_by="Board.position", cascade="all, delete-orphan"
    )
    fields: Mapped[list["FieldDefinition"]] = relationship(
        order_by="FieldDefinition.position", cascade="all, delete-orphan"
    )
    tag_colors: Mapped[list["Tag"]] = relationship(
        order_by="Tag.name", cascade="all, delete-orphan"
    )


class Board(TimestampMixin, Base):
    __tablename__ = "boards"
    __table_args__ = (UniqueConstraint("project_id", "slug"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(80))
    position: Mapped[float] = mapped_column(Float)
    color: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # Column rules (TT-056): {rule id: {"columns": [...], "value": ...}}; a rule that is off is absent.
    rules: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")

    project: Mapped[Project] = relationship(back_populates="boards")
    columns: Mapped[list["Column"]] = relationship(
        back_populates="board", order_by="Column.position", cascade="all, delete-orphan"
    )
    views: Mapped[list["SavedView"]] = relationship(
        order_by="SavedView.position", cascade="all, delete-orphan"
    )


class Column(Base):
    __tablename__ = "columns"

    id: Mapped[int] = mapped_column(primary_key=True)
    board_id: Mapped[int] = mapped_column(ForeignKey("boards.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(80))
    position: Mapped[float] = mapped_column(Float)
    wip_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_done: Mapped[bool] = mapped_column(Boolean, default=False)
    color: Mapped[str | None] = mapped_column(String(20), nullable=True)

    board: Mapped[Board] = relationship(back_populates="columns")
    tasks: Mapped[list["Task"]] = relationship(
        back_populates="column", order_by="Task.position", cascade="all, delete-orphan"
    )


class FieldDefinition(Base):
    """A custom task field, defined per project and shared by all its boards."""

    __tablename__ = "field_definitions"
    __table_args__ = (UniqueConstraint("project_id", "key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    key: Mapped[str] = mapped_column(String(60))
    label: Mapped[str] = mapped_column(String(100))
    type: Mapped[str] = mapped_column(String(12))
    options: Mapped[list[dict]] = mapped_column(JSONB, default=list, server_default="[]")
    position: Mapped[float] = mapped_column(Float, default=0)
    show_on_card: Mapped[bool] = mapped_column(Boolean, default=False)
    # Tasks, ideas or both (TT-070); a definition made before ideas had fields means tasks.
    applies_to: Mapped[str] = mapped_column(
        String(5), default=FieldApplies.tasks.value, server_default=FieldApplies.tasks.value
    )


class Tag(Base):
    """Colour for a tag name within a project. Tasks keep plain text[] tags."""

    __tablename__ = "tags"
    __table_args__ = (UniqueConstraint("project_id", "name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(60))
    color: Mapped[str] = mapped_column(String(20))


class SavedView(Base):
    __tablename__ = "saved_views"

    id: Mapped[int] = mapped_column(primary_key=True)
    board_id: Mapped[int] = mapped_column(ForeignKey("boards.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(80))
    filters: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")
    position: Mapped[float] = mapped_column(Float, default=0)


class Milestone(TimestampMixin, Base):
    """A dated goal of a project (a release, a deadline). A task is in at most one of them."""

    __tablename__ = "milestones"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    target_date: Mapped[date] = mapped_column(Date)
    description: Mapped[str] = mapped_column(Text, default="", server_default="")


class Task(TimestampMixin, Base):
    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_column_position", "column_id", "position"),
        Index("ix_tasks_project", "project_id"),
        UniqueConstraint("project_id", "number", name="uq_tasks_project_number"),
        Index("ix_tasks_tags", "tags", postgresql_using="gin"),
        Index("ix_tasks_fields", "fields", postgresql_using="gin"),
        # Task text search (TT-046); `tasks.search_vector()` builds the same expression.
        Index("ix_tasks_search", text(TASK_SEARCH_SQL), postgresql_using="gin"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    # Position in the project's sequence (the 1 in TT-001), whatever board the task is on.
    number: Mapped[int] = mapped_column(Integer)
    column_id: Mapped[int] = mapped_column(ForeignKey("columns.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(300))
    description: Mapped[str] = mapped_column(Text, default="")
    output: Mapped[str] = mapped_column(Text, default="", server_default="")
    # URLs of the pull requests that implement the task (any host), oldest first
    pull_requests: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    priority: Mapped[str] = mapped_column(String(10), default=Priority.medium.value)
    tags: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    position: Mapped[float] = mapped_column(Float)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    # Optional start of the work; without it the roadmap starts the bar at the creation date.
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    milestone_id: Mapped[int | None] = mapped_column(
        ForeignKey("milestones.id", ondelete="SET NULL"), nullable=True, index=True
    )
    source: Mapped[str] = mapped_column(String(10), default=Source.ui.value)
    fields: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")
    idea_id: Mapped[int | None] = mapped_column(
        ForeignKey("ideas.id", ondelete="SET NULL"), nullable=True
    )
    # Set on a subtask. One level only; deleting the parent leaves its subtasks as normal tasks.
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True
    )
    # Who the task is for (TT-041): someone who may write on its board when assigned.
    assignee_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True, index=True
    )

    column: Mapped[Column] = relationship(back_populates="tasks")
    # Only read, to build `key`; always loaded together with the task.
    project: Mapped[Project] = relationship(lazy="joined", innerjoin=True, viewonly=True)
    # Loaded with the task so responses can name it; set through `milestone_id` (services.tasks).
    milestone: Mapped[Milestone | None] = relationship(lazy="joined")
    # Loaded with the task so responses can name the assignee; set through services.tasks.
    assignee_user: Mapped["User | None"] = relationship(lazy="joined")

    @property
    def key(self) -> str:
        return f"{self.project.key}-{self.number:03d}"

    @property
    def assignee(self) -> str | None:
        return self.assignee_user.username if self.assignee_user else None

    # Not columns: filled in by services.links.annotate() so cards can show link indicators.
    link_count = 0
    blocked = False
    subtask_count = 0
    subtasks_done = 0
    parent_key = None
    assignee_access = True  # False when the assignee can no longer see the task (TT-041)
    # Set by services.column_rules.refusals() for the viewer (TT-056): {column id: [reasons]}.
    refused: ClassVar[dict] = {}


class Comment(Base):
    """A comment on a task or on a canvas note (exactly one of the two), by a person or Claude."""

    __tablename__ = "comments"
    __table_args__ = (
        CheckConstraint("(task_id IS NULL) <> (note_id IS NULL)", name="ck_comments_one_target"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    task_id: Mapped[int | None] = mapped_column(
        ForeignKey("tasks.id", ondelete="CASCADE"), index=True, nullable=True
    )
    note_id: Mapped[int | None] = mapped_column(
        ForeignKey("notes.id", ondelete="CASCADE"), index=True, nullable=True
    )
    author: Mapped[str] = mapped_column(String(10))  # "user" or "claude"
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Notification(Base):
    """Something a person should look at (TT-059, ADR-0015): only `mention` so far. Private to its
    recipient; access to the task is checked when it is read. Pruned after 90 days."""

    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notifications_user_id_id", "user_id", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))  # the recipient
    kind: Mapped[str] = mapped_column(String(20))
    actor: Mapped[str] = mapped_column(String(10))  # "user" or "claude"
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    task_id: Mapped[int | None] = mapped_column(
        ForeignKey("tasks.id", ondelete="CASCADE"), nullable=True
    )
    comment_id: Mapped[int | None] = mapped_column(
        ForeignKey("comments.id", ondelete="CASCADE"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    actor_user: Mapped["User | None"] = relationship(foreign_keys=[actor_user_id], lazy="joined")


class Image(Base):
    """An image of a task or an idea (TT-071, ADR-0018). The file is `<id.hex>` in the images
    directory. Owners are SET NULL, so a deleted task or idea leaves an ownerless row that
    `images.purge` removes with its file."""

    __tablename__ = "images"
    __table_args__ = (
        CheckConstraint("num_nonnulls(task_id, idea_id) <= 1", name="ck_images_one_owner"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    task_id: Mapped[int | None] = mapped_column(
        ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True
    )
    idea_id: Mapped[int | None] = mapped_column(
        ForeignKey("ideas.id", ondelete="SET NULL"), nullable=True, index=True
    )
    uploaded_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    content_type: Mapped[str] = mapped_column(String(20))
    size: Mapped[int] = mapped_column(Integer)
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class NoteGroup(TimestampMixin, Base):
    """A labelled area of the project's canvas. Its notes move with it."""

    __tablename__ = "note_groups"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(80), default="", server_default="")
    color: Mapped[str] = mapped_column(String(16), default="grey", server_default="grey")
    x: Mapped[float] = mapped_column(Float)
    y: Mapped[float] = mapped_column(Float)
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)


class Note(TimestampMixin, Base):
    """A sticky note on the project's canvas (one canvas per project)."""

    __tablename__ = "notes"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    group_id: Mapped[int | None] = mapped_column(
        ForeignKey("note_groups.id", ondelete="SET NULL"), index=True, nullable=True
    )
    text: Mapped[str] = mapped_column(String(500))
    color: Mapped[str] = mapped_column(String(16), default="yellow", server_default="yellow")
    x: Mapped[float] = mapped_column(Float)
    y: Mapped[float] = mapped_column(Float)
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    author: Mapped[str] = mapped_column(String(10))  # "user" or "claude"
    author_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    became_idea_id: Mapped[int | None] = mapped_column(
        ForeignKey("ideas.id", ondelete="SET NULL"), nullable=True
    )
    became_task_id: Mapped[int | None] = mapped_column(
        ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True
    )
    became_task = relationship("Task", lazy="joined", foreign_keys=[became_task_id])

    # Not columns: filled in by services.canvas so the canvas can show them.
    comment_count = 0
    became_task_board = None
    author_name = None

    @property
    def became_task_key(self) -> str | None:
        return self.became_task.key if self.became_task else None


class TaskLink(Base):
    """A typed link between two tasks of the same project, stored once as source -> target."""

    __tablename__ = "task_links"
    __table_args__ = (
        UniqueConstraint("source_id", "target_id", "type"),
        CheckConstraint("source_id <> target_id", name="ck_task_links_not_self"),
        Index("ix_task_links_target", "target_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"))
    target_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"))
    type: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Idea(TimestampMixin, Base):
    __tablename__ = "ideas"
    __table_args__ = (
        CheckConstraint("impact BETWEEN 1 AND 5", name="ck_ideas_impact"),
        CheckConstraint("effort BETWEEN 1 AND 5", name="ck_ideas_effort"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(300))
    body: Mapped[str] = mapped_column(Text, default="")
    problem: Mapped[str] = mapped_column(Text, default="", server_default="")
    outcome: Mapped[str] = mapped_column(Text, default="", server_default="")
    impact: Mapped[int | None] = mapped_column(Integer, nullable=True)
    effort: Mapped[int | None] = mapped_column(Integer, nullable=True)
    links: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    tags: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    status: Mapped[str] = mapped_column(String(12), default=IdeaStatus.new.value)
    # Custom field values by key (TT-070), validated by services.fields against the definitions
    # that apply to ideas.
    fields: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")
    # Who came up with it (TT-047): the creator by default, any member of the project.
    inventor_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True, index=True
    )
    # Loaded with the idea so responses can name the inventor; set through services.ideas.
    inventor_user: Mapped["User | None"] = relationship(lazy="joined")

    @property
    def inventor(self) -> str | None:
        return self.inventor_user.username if self.inventor_user else None

    inventor_access = True  # False when the inventor can no longer see the project (TT-047)


class ClaudeSession(TimestampMixin, Base):
    __tablename__ = "claude_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    external_session_id: Mapped[str] = mapped_column(String(100), unique=True)  # Claude Code's id
    project_id: Mapped[int | None] = mapped_column(
        ForeignKey("projects.id", ondelete="SET NULL"), nullable=True
    )
    # The person whose token recorded it (TT-025); None for sessions recorded before owners existed.
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    # A background agent's session points at the session that started it (TT-027).
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("claude_sessions.id", ondelete="SET NULL"), nullable=True, index=True
    )
    agent_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    web_session_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    transcript_path: Mapped[str | None] = mapped_column(String(1000), nullable=True)  # path only
    git_commit: Mapped[str | None] = mapped_column(String(64), nullable=True)
    claude_code_version: Mapped[str | None] = mapped_column(String(50), nullable=True)
    start_source: Mapped[str | None] = mapped_column(String(20), nullable=True)
    end_reason: Mapped[str | None] = mapped_column(String(40), nullable=True)
    last_active_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    title: Mapped[str] = mapped_column(String(300), default="")
    summary: Mapped[str] = mapped_column(Text, default="")
    notes: Mapped[list[dict]] = mapped_column(JSONB, default=list)
    cwd: Mapped[str | None] = mapped_column(String(500), nullable=True)
    git_branch: Mapped[str | None] = mapped_column(String(200), nullable=True)
    model: Mapped[str | None] = mapped_column(String(100), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SessionTask(Base):
    __tablename__ = "session_tasks"
    __table_args__ = (UniqueConstraint("session_id", "task_id", "relation"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("claude_sessions.id", ondelete="CASCADE"))
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"))
    relation: Mapped[str] = mapped_column(String(12), default=SessionRelation.worked_on.value)


class ActivityLog(Base):
    __tablename__ = "activity_log"
    __table_args__ = (Index("ix_activity_entity", "entity_type", "entity_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    entity_type: Mapped[str] = mapped_column(String(30))
    entity_id: Mapped[int] = mapped_column(Integer)
    action: Mapped[str] = mapped_column(String(30))
    # "claude" when the change came through the MCP endpoint, "user" otherwise.
    actor: Mapped[str] = mapped_column(String(10), default="user")
    # Who did it. Empty for rows written before accounts existed (and for system actions).
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    payload: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


# The audit trail is append-only below the application: the database refuses UPDATE and DELETE.
APPEND_ONLY_FUNCTION = """
CREATE OR REPLACE FUNCTION activity_log_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'activity_log is append-only';
END;
$$ LANGUAGE plpgsql
"""
APPEND_ONLY_TRIGGER = """
CREATE TRIGGER activity_log_append_only BEFORE UPDATE OR DELETE ON activity_log
FOR EACH ROW EXECUTE FUNCTION activity_log_append_only()
"""
# Tests build tables from the models, so the trigger is attached to table creation too.
event.listen(ActivityLog.__table__, "after_create", DDL(APPEND_ONLY_FUNCTION))
event.listen(ActivityLog.__table__, "after_create", DDL(APPEND_ONLY_TRIGGER))


class User(TimestampMixin, Base):
    """A person with an account. Never deleted (disabled instead), so history keeps its names."""

    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("app_role IN ('admin', 'user', 'auditor')", name="ck_users_app_role"),
        CheckConstraint("username ~ '^[a-z0-9._-]{3,40}$'", name="ck_users_username"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(40), unique=True)  # stored lower-case
    display_name: Mapped[str] = mapped_column(String(100), default="", server_default="")
    password_hash: Mapped[str] = mapped_column(Text)
    app_role: Mapped[str] = mapped_column(
        String(10), default=AppRole.user.value, server_default=AppRole.user.value
    )
    must_change_password: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false"
    )
    disabled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    failed_sign_ins: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Theme and mode (TT-040), so they follow the person across devices; see services/preferences.py.
    preferences: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")


class TotpCredential(Base):
    """A user's authenticator secret, encrypted. Unconfirmed until the first code is proven."""

    __tablename__ = "totp_credentials"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    secret_encrypted: Mapped[bytes] = mapped_column(LargeBinary)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_used_step: Mapped[int | None] = mapped_column(BigInteger, nullable=True)


class RecoveryCode(Base):
    __tablename__ = "recovery_codes"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    code_hash: Mapped[str] = mapped_column(String(64), unique=True)  # SHA-256 hex
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class UserSession(Base):
    """A signed-in browser. Only the SHA-256 of the cookie value is stored."""

    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    # Sent by the page as X-CSRF-Token on writes; useless without the cookie.
    csrf_token: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class PendingLogin(Base):
    """Between the password step and the code step. Short-lived and single use."""

    __tablename__ = "pending_logins"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ApiToken(Base):
    """A personal token for Claude and scripts. Only the SHA-256 of the value is stored."""

    __tablename__ = "api_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    token_prefix: Mapped[str] = mapped_column(String(12))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ProjectMembership(Base):
    __tablename__ = "project_memberships"
    __table_args__ = (
        UniqueConstraint("project_id", "user_id"),
        CheckConstraint(
            "role IN ('admin', 'editor', 'reviewer', 'auditor')", name="ck_project_memberships_role"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    role: Mapped[str] = mapped_column(String(10))


class BoardMembership(Base):
    """A member's role on one board, in place of their project role. Never admin."""

    __tablename__ = "board_memberships"
    __table_args__ = (
        UniqueConstraint("board_id", "user_id"),
        CheckConstraint(
            "role IN ('editor', 'reviewer', 'auditor')", name="ck_board_memberships_role"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    board_id: Mapped[int] = mapped_column(ForeignKey("boards.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    role: Mapped[str] = mapped_column(String(10))


class ReportSchedule(TimestampMixin, Base):
    """A scheduled analytics report of one project tab (TT-023). Made by the runner as its creator."""

    __tablename__ = "report_schedules"
    __table_args__ = (
        CheckConstraint("frequency IN ('weekly', 'monthly')", name="ck_report_schedules_frequency"),
        CheckConstraint(
            "weekday IS NULL OR weekday BETWEEN 1 AND 7", name="ck_report_schedules_weekday"
        ),
        CheckConstraint(
            "day_of_month IS NULL OR day_of_month BETWEEN 1 AND 28", name="ck_report_schedules_day"
        ),
        CheckConstraint("hour BETWEEN 0 AND 23", name="ck_report_schedules_hour"),
        CheckConstraint("retention BETWEEN 1 AND 52", name="ck_report_schedules_retention"),
        Index("ix_report_schedules_due", "active", "next_due_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String(120))
    frequency: Mapped[str] = mapped_column(String(10))
    weekday: Mapped[int | None] = mapped_column(Integer, nullable=True)  # 1 Monday .. 7 Sunday
    day_of_month: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hour: Mapped[int] = mapped_column(Integer)
    timezone: Mapped[str] = mapped_column(String(64))
    tab: Mapped[str] = mapped_column(String(30))
    filters: Mapped[dict] = mapped_column(JSONB, default=dict)
    retention: Mapped[int] = mapped_column(Integer, default=12)
    webhook_url_encrypted: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    paused_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    next_due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ReportRun(Base):
    """One made report: the tab's numbers (snapshot) and its CSV files, kept in the database."""

    __tablename__ = "report_runs"
    __table_args__ = (
        UniqueConstraint("schedule_id", "due_at", name="uq_report_runs_schedule_due"),
        CheckConstraint("status IN ('ok', 'late', 'failed')", name="ck_report_runs_status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    schedule_id: Mapped[int] = mapped_column(
        ForeignKey("report_schedules.id", ondelete="CASCADE"), index=True
    )
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    made_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(10))
    reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    snapshot: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    files: Mapped[dict] = mapped_column(JSONB, default=dict)  # {file name: CSV text}
    webhook_status: Mapped[str | None] = mapped_column(String(60), nullable=True)
