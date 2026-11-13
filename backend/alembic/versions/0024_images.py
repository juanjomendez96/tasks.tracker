"""images (TT-071)

`images`: one row per image of a task or an idea (ADR-0018); the file lives on the `images`
volume, named by the id. Owners are SET NULL so `images.purge` finds what a delete left behind.
New table, no backfill.

down_revision is 0022 on the TT-071 branch; it is re-pointed onto TT-070's 0023 when rebasing.

Revision ID: 0024
Revises: 0022
"""

import sqlalchemy as sa

from alembic import op

revision = "0024"
down_revision = "0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "images",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "task_id", sa.Integer(), sa.ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True
        ),
        sa.Column(
            "idea_id", sa.Integer(), sa.ForeignKey("ideas.id", ondelete="SET NULL"), nullable=True
        ),
        sa.Column("uploaded_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("content_type", sa.String(20), nullable=False),
        sa.Column("size", sa.Integer(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=False),
        sa.Column("height", sa.Integer(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint("num_nonnulls(task_id, idea_id) <= 1", name="ck_images_one_owner"),
    )
    op.create_index("ix_images_task_id", "images", ["task_id"])
    op.create_index("ix_images_idea_id", "images", ["idea_id"])


def downgrade() -> None:
    op.drop_index("ix_images_idea_id", table_name="images")
    op.drop_index("ix_images_task_id", table_name="images")
    op.drop_table("images")
