"""session agents: parent session and agent type on claude_sessions (TT-027)

A background agent (subagent) is recorded as its own session, pointing at the session that started
it. Two nullable columns and a foreign key; nothing existing changes.

Revision ID: 0016
Revises: 0015
"""

import sqlalchemy as sa

from alembic import op

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("claude_sessions", sa.Column("parent_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "claude_sessions_parent_id_fkey",
        "claude_sessions",
        "claude_sessions",
        ["parent_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_claude_sessions_parent_id", "claude_sessions", ["parent_id"])
    op.add_column("claude_sessions", sa.Column("agent_type", sa.String(length=100), nullable=True))


def downgrade() -> None:
    op.drop_column("claude_sessions", "agent_type")
    op.drop_index("ix_claude_sessions_parent_id", table_name="claude_sessions")
    op.drop_constraint("claude_sessions_parent_id_fkey", "claude_sessions", type_="foreignkey")
    op.drop_column("claude_sessions", "parent_id")
