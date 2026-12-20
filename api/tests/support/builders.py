from datetime import datetime
from itertools import count
from typing import Final

from helpdesk.core.database import Database, utc_now, write_transaction
from helpdesk.core.security import (
    SESSION_COOKIE_NAME,
    Principal,
    Role,
    create_session_token,
)
from helpdesk.core.settings import Settings
from helpdesk.features.auth.models import User
from helpdesk.features.auth.passwords import hash_password
from helpdesk.features.auth.service import DEMO_EMPLOYEE_EMAIL, DEMO_SUPPORT_EMAIL
from helpdesk.features.tickets.models import (
    Category,
    Priority,
    Ticket,
    TicketEvent,
    TicketEventType,
    TicketStatus,
)

DEFAULT_USER_PASSWORD: Final = "correct-horse-battery-staple"

_user_sequence = count(1)
_ticket_sequence = count(1)


async def persist_user(
    database: Database,
    *,
    email: str | None = None,
    name: str | None = None,
    password: str = DEFAULT_USER_PASSWORD,
    role: Role = Role.EMPLOYEE,
) -> User:
    number = next(_user_sequence)
    user = User(
        email=(email or f"user-{number}@helpdesk.example").lower(),
        name=name or f"Test User {number}",
        password_hash=hash_password(password),
        role=role,
    )

    async with database.session_factory() as session, write_transaction(session):
        session.add(user)
        await session.flush()

    return user


async def persist_demo_users(database: Database) -> tuple[User, User]:
    employee = await persist_user(
        database, email=DEMO_EMPLOYEE_EMAIL, name="Demo Employee", role=Role.EMPLOYEE
    )
    support = await persist_user(
        database, email=DEMO_SUPPORT_EMAIL, name="Demo Support", role=Role.SUPPORT
    )

    return employee, support


async def persist_ticket(
    database: Database,
    *,
    reporter: User,
    title: str | None = None,
    description: str = "Issue reported during integration testing.",
    category: Category = Category.IT,
    priority: Priority = Priority.MEDIUM,
    status: TicketStatus = TicketStatus.OPEN,
    assignee: User | None = None,
    version: int = 1,
    created_at: datetime | None = None,
) -> Ticket:
    number = next(_ticket_sequence)
    timestamp = created_at or utc_now()
    ticket = Ticket(
        title=title or f"Sample ticket {number}",
        description=description,
        category=category,
        priority=priority,
        status=status,
        reporter_id=reporter.id,
        assignee_id=assignee.id if assignee is not None else None,
        version=version,
        created_at=timestamp,
        updated_at=timestamp,
    )

    async with database.session_factory() as session, write_transaction(session):
        session.add(ticket)
        await session.flush()

        session.add(
            TicketEvent(
                ticket_id=ticket.id,
                type=TicketEventType.CREATED,
                from_status=None,
                to_status=TicketStatus.OPEN,
                actor_id=reporter.id,
                occurred_at=timestamp,
            )
        )
        await session.flush()

    return ticket


def session_headers(user: User, settings: Settings) -> dict[str, str]:
    token = create_session_token(Principal(user_id=user.id, role=user.role), settings)
    return {"Cookie": f"{SESSION_COOKIE_NAME}={token}"}
