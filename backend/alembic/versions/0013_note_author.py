"""canvas: notes.author_user_id, the person who made the note

Nullable: notes made before this revision have no recorded person (shown without a name).

Revision ID: 0013
Revises: 0012
"""

import sqlalchemy as sa

from alembic import op

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("notes", sa.Column("author_user_id", sa.Integer(), nullable=True))
    op.create_foreign_key("notes_author_user_id_fkey", "notes", "users", ["author_user_id"], ["id"])


def downgrade() -> None:
    op.drop_constraint("notes_author_user_id_fkey", "notes", type_="foreignkey")
    op.drop_column("notes", "author_user_id")
