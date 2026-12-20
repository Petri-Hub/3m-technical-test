import asyncio
import logging
import secrets
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Final

from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.database import open_database, write_transaction
from helpdesk.core.settings import Settings
from helpdesk.features.auth.models import User
from helpdesk.features.auth.passwords import hash_password
from helpdesk.features.auth.repository import UserRepository
from helpdesk.features.tickets import workflow
from helpdesk.features.tickets.models import Ticket, TicketStatus
from helpdesk.features.tickets.repository import TicketRepository
from helpdesk.features.tickets.schemas import NewTicket, TicketEdit
from helpdesk.seed.catalog import SEED_USERS
from helpdesk.seed.plan import (
    SEED_WINDOW_DAYS,
    PlannedEdit,
    PlannedTransition,
    TicketPlan,
    build_ticket_plans,
    resolve_reference_time,
)

_UNPRINTABLE_ALPHABET: Final = (*(chr(code) for code in range(1, 32)), "\x7f")
_UNPRINTABLE_PASSWORD_LENGTH: Final = 32
_USER_JOIN_LEAD_DAYS: Final = 14

_LOGGER = logging.getLogger(__name__)


@dataclass(frozen=True)
class SeedResult:
    seeded: bool
    users: int
    tickets: int
    events: int


def run_seed(
    settings: Settings | None = None,
    *,
    reference_time: datetime | None = None,
) -> SeedResult:
    resolved_settings = settings or _cli_settings()
    result = asyncio.run(seed_database(resolved_settings, reference_time=reference_time))

    if result.seeded:
        _LOGGER.info(
            "Seeded %d users, %d tickets and %d history events.",
            result.users,
            result.tickets,
            result.events,
        )
    else:
        _LOGGER.info("Skipped seeding because users already exist.")

    return result


async def seed_database(
    settings: Settings,
    *,
    reference_time: datetime | None = None,
) -> SeedResult:
    database = open_database(settings.database_url)
    try:
        async with database.session_factory() as session:
            return await seed_session(session, reference_time=reference_time)
    finally:
        await database.dispose()


async def seed_session(
    session: AsyncSession,
    *,
    reference_time: datetime | None = None,
) -> SeedResult:
    async with session.begin():
        if await _has_any_users(session):
            return SeedResult(seeded=False, users=0, tickets=0, events=0)

    anchor = resolve_reference_time(reference_time)
    plans = build_ticket_plans(anchor)
    password_hashes = await _hash_seed_passwords(len(SEED_USERS))

    async with write_transaction(session):
        if await _has_any_users(session):
            return SeedResult(seeded=False, users=0, tickets=0, events=0)

        users_by_email = await _insert_users(session, password_hashes, anchor)
        event_count = await _insert_tickets(session, plans, users_by_email)

    return SeedResult(
        seeded=True,
        users=len(users_by_email),
        tickets=len(plans),
        events=event_count,
    )


def _cli_settings() -> Settings:
    return Settings(session_secret=SecretStr("seed-cli-placeholder"))


async def _has_any_users(session: AsyncSession) -> bool:
    result = await session.execute(select(User.id).limit(1))
    return result.scalar_one_or_none() is not None


async def _hash_seed_passwords(count: int) -> list[str]:
    passwords = [_unprintable_password() for _ in range(count)]
    return [await asyncio.to_thread(hash_password, password) for password in passwords]


def _unprintable_password() -> str:
    return "".join(
        secrets.choice(_UNPRINTABLE_ALPHABET) for _ in range(_UNPRINTABLE_PASSWORD_LENGTH)
    )


async def _insert_users(
    session: AsyncSession,
    password_hashes: Sequence[str],
    anchor: datetime,
) -> dict[str, User]:
    repository = UserRepository(session)
    users_by_email: dict[str, User] = {}
    base_joined_at = anchor - timedelta(days=SEED_WINDOW_DAYS + _USER_JOIN_LEAD_DAYS)

    for index, seed_user in enumerate(SEED_USERS):
        user = await repository.add(
            email=seed_user.email.lower(),
            name=seed_user.name,
            password_hash=password_hashes[index],
            role=seed_user.role,
        )
        user.created_at = base_joined_at + timedelta(hours=index * 6)
        users_by_email[user.email] = user

    await session.flush()
    return users_by_email


async def _insert_tickets(
    session: AsyncSession,
    plans: Sequence[TicketPlan],
    users_by_email: dict[str, User],
) -> int:
    repository = TicketRepository(session)
    total_events = 0

    for plan in plans:
        total_events += await _persist_ticket_plan(repository, plan, users_by_email)

    return total_events


async def _persist_ticket_plan(
    tickets: TicketRepository,
    plan: TicketPlan,
    users_by_email: dict[str, User],
) -> int:
    reporter = users_by_email[plan.reporter_email]
    ticket = await _create_seed_ticket(tickets, plan, reporter.id)
    events = 1

    if plan.edit_step is not None:
        await _apply_seed_edit(tickets, ticket.id, plan.edit_step, reporter.id)
        events += 1

    for step in plan.transitions:
        actor = users_by_email[step.actor_email]
        await _apply_seed_transition(tickets, ticket.id, step, actor.id)
        events += 1

    return events


async def _create_seed_ticket(
    tickets: TicketRepository,
    plan: TicketPlan,
    reporter_id: int,
) -> Ticket:
    payload = NewTicket(
        title=plan.ticket.title,
        description=plan.ticket.description,
        category=plan.ticket.category,
        priority=plan.ticket.priority,
    )

    return await tickets.create(payload, reporter_id, plan.created_at)


async def _apply_seed_edit(
    tickets: TicketRepository,
    ticket_id: int,
    step: PlannedEdit,
    reporter_id: int,
) -> None:
    current = await _require_ticket(tickets, ticket_id)
    if current.status is not TicketStatus.OPEN:
        raise RuntimeError(f"Seed edit attempted on non-OPEN ticket #{ticket_id}")

    payload = TicketEdit(
        title=step.edit.title,
        description=step.edit.description,
        category=step.edit.category,
        priority=step.edit.priority,
        version=current.version,
    )
    applied = await tickets.apply_edit(ticket_id, payload, step.occurred_at)
    if not applied:
        raise RuntimeError(f"Seed edit failed version check on ticket #{ticket_id}")

    await tickets.record_edit(ticket_id, reporter_id, step.occurred_at)


async def _apply_seed_transition(
    tickets: TicketRepository,
    ticket_id: int,
    step: PlannedTransition,
    actor_id: int,
) -> None:
    current = await _require_ticket(tickets, ticket_id)
    previous_status = current.status
    move = workflow.move(previous_status, step.to_status)
    assignee_id = move.assignee_after(current, actor_id)

    applied = await tickets.apply_move(
        ticket_id,
        current.version,
        move.to_status,
        assignee_id,
        step.occurred_at,
    )
    if not applied:
        raise RuntimeError(f"Seed transition failed version check on ticket #{ticket_id}")

    await tickets.record_status_change(
        ticket_id,
        previous_status,
        move.to_status,
        actor_id,
        step.occurred_at,
    )


async def _require_ticket(tickets: TicketRepository, ticket_id: int) -> Ticket:
    ticket = await tickets.find(ticket_id)
    if ticket is None:
        raise RuntimeError(f"Seeded ticket #{ticket_id} could not be reloaded")

    return ticket
