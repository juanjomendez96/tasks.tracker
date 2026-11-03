"""canvas: note_groups, notes, and comments that belong to a task or to a note

Existing comment rows keep their task_id and get note_id NULL, so the new check constraint
`ck_comments_one_target` (exactly one target) holds for them without any rewrite. Nothing else
changes: activity_log, with its append-only trigger, is not touched. The downgrade stops while
note comments exist, because dropping `note_id` would orphan them (REQ-TT-011-32).

Revision ID: 0012
Revises: 0011
"""

import sqlalchemy as sa

from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None


def _stamps() -> list[sa.Column]:
    return [
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    ]


def upgrade() -> None:
    op.create_table(
        "note_groups",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=80), server_default="", nullable=False),
        sa.Column("color", sa.String(length=16), server_default="grey", nullable=False),
        sa.Column("x", sa.Float(), nullable=False),
        sa.Column("y", sa.Float(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=False),
        sa.Column("height", sa.Integer(), nullable=False),
        *_stamps(),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_note_groups_project_id", "note_groups", ["project_id"])
    op.create_table(
        "notes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("group_id", sa.Integer(), nullable=True),
        sa.Column("text", sa.String(length=500), nullable=False),
        sa.Column("color", sa.String(length=16), server_default="yellow", nullable=False),
        sa.Column("x", sa.Float(), nullable=False),
        sa.Column("y", sa.Float(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=False),
        sa.Column("height", sa.Integer(), nullable=False),
        sa.Column("author", sa.String(length=10), nullable=False),
        sa.Column("became_idea_id", sa.Integer(), nullable=True),
        sa.Column("became_task_id", sa.Integer(), nullable=True),
        *_stamps(),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["group_id"], ["note_groups.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["became_idea_id"], ["ideas.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["became_task_id"], ["tasks.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_notes_project_id", "notes", ["project_id"])
    op.create_index("ix_notes_group_id", "notes", ["group_id"])

    op.add_column("comments", sa.Column("note_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "comments_note_id_fkey", "comments", "notes", ["note_id"], ["id"], ondelete="CASCADE"
    )
    op.create_index("ix_comments_note_id", "comments", ["note_id"])
    op.alter_column("comments", "task_id", existing_type=sa.Integer(), nullable=True)
    op.create_check_constraint(
        "ck_comments_one_target", "comments", "(task_id IS NULL) <> (note_id IS NULL)"
    )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.scalar(sa.text("SELECT count(*) FROM comments WHERE note_id IS NOT NULL")):
        raise RuntimeError(
            "cannot downgrade: comments on canvas notes exist; delete the notes (or those "
            "comments) first, nothing was changed"
        )
    op.drop_constraint("ck_comments_one_target", "comments", type_="check")
    op.alter_column("comments", "task_id", existing_type=sa.Integer(), nullable=False)
    op.drop_index("ix_comments_note_id", table_name="comments")
    op.drop_constraint("comments_note_id_fkey", "comments", type_="foreignkey")
    op.drop_column("comments", "note_id")
    op.drop_index("ix_notes_group_id", table_name="notes")
    op.drop_index("ix_notes_project_id", table_name="notes")
    op.drop_table("notes")
    op.drop_index("ix_note_groups_project_id", table_name="note_groups")
    op.drop_table("note_groups")
