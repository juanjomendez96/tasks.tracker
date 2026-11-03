"""reports: report_schedules and report_runs (TT-023)

Scheduled analytics reports: a schedule per project tab, and the runs it made (the tab's numbers
as a JSON snapshot plus its CSV files). New tables only; nothing existing changes, so the
downgrade simply drops them.

Revision ID: 0015
Revises: 0013 (switch to 0014 when TT-025's migration is on main)
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0015"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "report_schedules",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "project_id",
            sa.Integer(),
            sa.ForeignKey("projects.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("frequency", sa.String(10), nullable=False),
        sa.Column("weekday", sa.Integer(), nullable=True),
        sa.Column("day_of_month", sa.Integer(), nullable=True),
        sa.Column("hour", sa.Integer(), nullable=False),
        sa.Column("timezone", sa.String(64), nullable=False),
        sa.Column("tab", sa.String(30), nullable=False),
        sa.Column("filters", postgresql.JSONB(), nullable=False),
        sa.Column("retention", sa.Integer(), nullable=False),
        sa.Column("webhook_url_encrypted", sa.LargeBinary(), nullable=True),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("paused_reason", sa.String(300), nullable=True),
        sa.Column("next_due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint(
            "frequency IN ('weekly', 'monthly')", name="ck_report_schedules_frequency"
        ),
        sa.CheckConstraint(
            "weekday IS NULL OR weekday BETWEEN 1 AND 7", name="ck_report_schedules_weekday"
        ),
        sa.CheckConstraint(
            "day_of_month IS NULL OR day_of_month BETWEEN 1 AND 28", name="ck_report_schedules_day"
        ),
        sa.CheckConstraint("hour BETWEEN 0 AND 23", name="ck_report_schedules_hour"),
        sa.CheckConstraint("retention BETWEEN 1 AND 52", name="ck_report_schedules_retention"),
    )
    op.create_index("ix_report_schedules_project_id", "report_schedules", ["project_id"])
    op.create_index("ix_report_schedules_due", "report_schedules", ["active", "next_due_at"])

    op.create_table(
        "report_runs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "schedule_id",
            sa.Integer(),
            sa.ForeignKey("report_schedules.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("made_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(10), nullable=False),
        sa.Column("reason", sa.String(300), nullable=True),
        sa.Column("snapshot", postgresql.JSONB(), nullable=True),
        sa.Column("files", postgresql.JSONB(), nullable=False),
        sa.Column("webhook_status", sa.String(60), nullable=True),
        sa.UniqueConstraint("schedule_id", "due_at", name="uq_report_runs_schedule_due"),
        sa.CheckConstraint("status IN ('ok', 'late', 'failed')", name="ck_report_runs_status"),
    )
    op.create_index("ix_report_runs_schedule_id", "report_runs", ["schedule_id"])


def downgrade() -> None:
    op.drop_index("ix_report_runs_schedule_id", table_name="report_runs")
    op.drop_table("report_runs")
    op.drop_index("ix_report_schedules_due", table_name="report_schedules")
    op.drop_index("ix_report_schedules_project_id", table_name="report_schedules")
    op.drop_table("report_schedules")
