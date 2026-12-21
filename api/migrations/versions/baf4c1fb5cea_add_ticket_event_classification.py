"""Add classification columns and RECLASSIFIED event type to ticket_events.

Revision ID: baf4c1fb5cea
Revises: 7d38aa5b085a
Create Date: 2026-12-20 21:13:17.451857
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "baf4c1fb5cea"
down_revision: str | Sequence[str] | None = "7d38aa5b085a"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("ticket_events", schema=None) as batch_op:
        batch_op.alter_column(
            "type",
            existing_type=sa.Enum(
                "CREATED",
                "STATUS_CHANGED",
                "EDITED",
                name="ticketeventtype",
                native_enum=False,
                length=16,
            ),
            type_=sa.Enum(
                "CREATED",
                "STATUS_CHANGED",
                "EDITED",
                "RECLASSIFIED",
                name="ticketeventtype",
                native_enum=False,
                length=16,
            ),
            existing_nullable=False,
        )
        batch_op.add_column(
            sa.Column(
                "category",
                sa.Enum(
                    "IT",
                    "FACILITIES",
                    "HR",
                    "OTHER",
                    name="category",
                    native_enum=False,
                    length=16,
                ),
                nullable=True,
            )
        )
        batch_op.add_column(
            sa.Column(
                "priority",
                sa.Enum(
                    "LOW",
                    "MEDIUM",
                    "HIGH",
                    "URGENT",
                    name="priority",
                    native_enum=False,
                    length=16,
                ),
                nullable=True,
            )
        )


def downgrade() -> None:
    with op.batch_alter_table("ticket_events", schema=None) as batch_op:
        batch_op.drop_column("priority")
        batch_op.drop_column("category")
        batch_op.alter_column(
            "type",
            existing_type=sa.Enum(
                "CREATED",
                "STATUS_CHANGED",
                "EDITED",
                "RECLASSIFIED",
                name="ticketeventtype",
                native_enum=False,
                length=16,
            ),
            type_=sa.Enum(
                "CREATED",
                "STATUS_CHANGED",
                "EDITED",
                name="ticketeventtype",
                native_enum=False,
                length=16,
            ),
            existing_nullable=False,
        )
