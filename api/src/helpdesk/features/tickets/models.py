from datetime import datetime
from enum import StrEnum
from typing import Final

from sqlalchemy import CheckConstraint, Enum, ForeignKey, Index, Integer, Text, text
from sqlalchemy.engine import Dialect
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import TypeDecorator

from helpdesk.core.database import Base, utc_now
from helpdesk.features.auth.models import User


class Category(StrEnum):
    IT = "IT"
    FACILITIES = "FACILITIES"
    HR = "HR"
    OTHER = "OTHER"


class Priority(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    URGENT = "URGENT"


class TicketStatus(StrEnum):
    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"
    CLOSED = "CLOSED"


class TicketEventType(StrEnum):
    CREATED = "CREATED"
    STATUS_CHANGED = "STATUS_CHANGED"
    EDITED = "EDITED"
    RECLASSIFIED = "RECLASSIFIED"


PRIORITY_RANKS: Final[dict[Priority, int]] = {
    Priority.LOW: 1,
    Priority.MEDIUM: 2,
    Priority.HIGH: 3,
    Priority.URGENT: 4,
}

_RANK_TO_PRIORITY: Final[dict[int, Priority]] = {
    rank: priority for priority, rank in PRIORITY_RANKS.items()
}


class PriorityRank(TypeDecorator[Priority]):
    impl = Integer
    cache_ok = True

    def process_bind_param(self, value: Priority | None, dialect: Dialect) -> int | None:
        if value is None:
            return None

        return PRIORITY_RANKS[Priority(value)]

    def process_result_value(self, value: int | None, dialect: Dialect) -> Priority | None:
        if value is None:
            return None

        return _RANK_TO_PRIORITY[value]


class Ticket(Base):
    __tablename__ = "tickets"
    __table_args__ = (
        CheckConstraint("priority BETWEEN 1 AND 4", name="priority_range"),
        CheckConstraint("version >= 1", name="version_positive"),
        Index("ix_tickets_status_id", "status", "id"),
        Index("ix_tickets_status_priority_id", "status", "priority", "id"),
        Index("ix_tickets_priority_id", "priority", "id"),
        Index("ix_tickets_reporter_id_id", "reporter_id", "id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[Category] = mapped_column(
        Enum(Category, native_enum=False, length=16),
        nullable=False,
    )
    priority: Mapped[Priority] = mapped_column(PriorityRank(), nullable=False)
    status: Mapped[TicketStatus] = mapped_column(
        Enum(TicketStatus, native_enum=False, length=16),
        nullable=False,
        default=TicketStatus.OPEN,
        server_default=TicketStatus.OPEN.value,
    )
    reporter_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    assignee_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=1,
        server_default=text("1"),
    )
    created_at: Mapped[datetime] = mapped_column(nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(nullable=False, default=utc_now)

    reporter: Mapped[User] = relationship(foreign_keys=[reporter_id], lazy="raise")
    assignee: Mapped[User | None] = relationship(foreign_keys=[assignee_id], lazy="raise")
    events: Mapped[list[TicketEvent]] = relationship(
        back_populates="ticket",
        order_by="TicketEvent.id",
        lazy="raise",
    )


class TicketEvent(Base):
    __tablename__ = "ticket_events"
    __table_args__ = (Index("ix_ticket_events_ticket_id_id", "ticket_id", "id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ticket_id: Mapped[int] = mapped_column(ForeignKey("tickets.id"), nullable=False)
    type: Mapped[TicketEventType] = mapped_column(
        Enum(TicketEventType, native_enum=False, length=16),
        nullable=False,
    )
    from_status: Mapped[TicketStatus | None] = mapped_column(
        Enum(TicketStatus, native_enum=False, length=16),
        nullable=True,
    )
    to_status: Mapped[TicketStatus] = mapped_column(
        Enum(TicketStatus, native_enum=False, length=16),
        nullable=False,
    )
    category: Mapped[Category | None] = mapped_column(
        Enum(Category, native_enum=False, length=16),
        nullable=True,
    )
    priority: Mapped[Priority | None] = mapped_column(
        Enum(Priority, native_enum=False, length=16),
        nullable=True,
    )
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(nullable=False, default=utc_now)

    ticket: Mapped[Ticket] = relationship(back_populates="events", lazy="raise")
    actor: Mapped[User] = relationship(foreign_keys=[actor_id], lazy="raise")
