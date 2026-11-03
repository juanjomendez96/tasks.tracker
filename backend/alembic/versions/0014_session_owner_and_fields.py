"""claude_sessions: owner and the fields the Claude Code hooks report (TT-025)

user_id is nullable: sessions recorded before this revision have no known owner.

Revision ID: 0014
Revises: 0013
"""

import sqlalchemy as sa

from alembic import op

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None

COLUMNS = (
    ("web_session_id", sa.String(100)),
    ("transcript_path", sa.String(1000)),
    ("git_commit", sa.String(64)),
    ("claude_code_version", sa.String(50)),
    ("start_source", sa.String(20)),
    ("end_reason", sa.String(40)),
)


def upgrade() -> None:
    op.add_column("claude_sessions", sa.Column("user_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "claude_sessions_user_id_fkey", "claude_sessions", "users", ["user_id"], ["id"]
    )
    op.create_index("ix_claude_sessions_user_id", "claude_sessions", ["user_id"])
    for name, kind in COLUMNS:
        op.add_column("claude_sessions", sa.Column(name, kind, nullable=True))
    op.add_column(
        "claude_sessions",
        sa.Column("last_active_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("claude_sessions", "last_active_at")
    for name, _ in reversed(COLUMNS):
        op.drop_column("claude_sessions", name)
    op.drop_index("ix_claude_sessions_user_id", table_name="claude_sessions")
    op.drop_constraint("claude_sessions_user_id_fkey", "claude_sessions", type_="foreignkey")
    op.drop_column("claude_sessions", "user_id")
