import asyncio
import logging
import random
import secrets
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Final

from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.database import open_database, utc_now, write_transaction
from helpdesk.core.security import Role
from helpdesk.core.settings import Settings
from helpdesk.features.auth.models import User
from helpdesk.features.auth.passwords import hash_password
from helpdesk.features.auth.repository import UserRepository
from helpdesk.features.auth.service import DEMO_EMPLOYEE_EMAIL
from helpdesk.features.tickets import workflow
from helpdesk.features.tickets.models import Priority, Ticket, TicketStatus
from helpdesk.features.tickets.repository import TicketRepository
from helpdesk.features.tickets.schemas import NewTicket, TicketEdit
from helpdesk.seed.catalog import SEED_TICKETS, SEED_USERS, SeedEdit, SeedTicket

RANDOM_SEED: Final = 20261220
SEED_WINDOW_DAYS: Final = 21

_UNPRINTABLE_ALPHABET: Final = (*(chr(code) for code in range(1, 32)), "\x7f")
_UNPRINTABLE_PASSWORD_LENGTH: Final = 32
_TIMELINE_END_MARGIN: Final = timedelta(minutes=15)
_USER_JOIN_LEAD_DAYS: Final = 14

_LOGGER = logging.getLogger(__name__)


class LifecyclePath(StrEnum):
    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"
    CLOSED = "CLOSED"
    REOPENED_IN_PROGRESS = "REOPENED_IN_PROGRESS"
    REOPENED_RESOLVED = "REOPENED_RESOLVED"
    REOPENED_CLOSED = "REOPENED_CLOSED"


@dataclass(frozen=True)
class SeedResult:
    seeded: bool
    users: int
    tickets: int
    events: int


@dataclass(frozen=True)
class PlannedEdit:
    edit: SeedEdit
    occurred_at: datetime


@dataclass(frozen=True)
class PlannedTransition:
    to_status: TicketStatus
    actor_email: str
    occurred_at: datetime


@dataclass(frozen=True)
class TicketPlan:
    ticket: SeedTicket
    reporter_email: str
    created_at: datetime
    edit_step: PlannedEdit | None
    transitions: tuple[PlannedTransition, ...]


_LIFECYCLE_MOVES: Final[dict[LifecyclePath, tuple[TicketStatus, ...]]] = {
    LifecyclePath.OPEN: (),
    LifecyclePath.IN_PROGRESS: (TicketStatus.IN_PROGRESS,),
    LifecyclePath.RESOLVED: (TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED),
    LifecyclePath.CLOSED: (TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED, TicketStatus.CLOSED),
    LifecyclePath.REOPENED_IN_PROGRESS: (
        TicketStatus.IN_PROGRESS,
        TicketStatus.RESOLVED,
        TicketStatus.IN_PROGRESS,
    ),
    LifecyclePath.REOPENED_RESOLVED: (
        TicketStatus.IN_PROGRESS,
        TicketStatus.RESOLVED,
        TicketStatus.IN_PROGRESS,
        TicketStatus.RESOLVED,
    ),
    LifecyclePath.REOPENED_CLOSED: (
        TicketStatus.IN_PROGRESS,
        TicketStatus.RESOLVED,
        TicketStatus.IN_PROGRESS,
        TicketStatus.RESOLVED,
        TicketStatus.CLOSED,
    ),
}

_LIFECYCLE_SLOTS: Final[tuple[LifecyclePath, ...]] = (
    (LifecyclePath.OPEN,) * 14
    + (LifecyclePath.IN_PROGRESS,) * 12
    + (LifecyclePath.REOPENED_IN_PROGRESS,) * 4
    + (LifecyclePath.RESOLVED,) * 11
    + (LifecyclePath.REOPENED_RESOLVED,) * 3
    + (LifecyclePath.CLOSED,) * 14
    + (LifecyclePath.REOPENED_CLOSED,) * 2
)

_AGE_BAND_HOURS: Final[dict[LifecyclePath, tuple[int, int]]] = {
    LifecyclePath.OPEN: (2, 96),
    LifecyclePath.IN_PROGRESS: (18, 216),
    LifecyclePath.REOPENED_IN_PROGRESS: (120, 360),
    LifecyclePath.RESOLVED: (96, 384),
    LifecyclePath.REOPENED_RESOLVED: (192, 456),
    LifecyclePath.CLOSED: (192, 504),
    LifecyclePath.REOPENED_CLOSED: (288, 504),
}

_CLAIM_HOURS_BY_PRIORITY: Final[dict[Priority, tuple[float, float]]] = {
    Priority.URGENT: (0.25, 2.0),
    Priority.HIGH: (0.5, 5.0),
    Priority.MEDIUM: (1.0, 10.0),
    Priority.LOW: (2.0, 18.0),
}

_RESOLVE_HOURS_BY_PRIORITY: Final[dict[Priority, tuple[float, float]]] = {
    Priority.URGENT: (1.0, 12.0),
    Priority.HIGH: (4.0, 36.0),
    Priority.MEDIUM: (12.0, 72.0),
    Priority.LOW: (24.0, 96.0),
}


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

    anchor = _resolve_reference_time(reference_time)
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


def build_ticket_plans(reference_time: datetime) -> tuple[TicketPlan, ...]:
    anchor = _resolve_reference_time(reference_time)
    rng = random.Random(RANDOM_SEED)

    shuffled_tickets = list(SEED_TICKETS)
    rng.shuffle(shuffled_tickets)

    reporter_slots = _reporter_email_slots(rng)
    support_emails = tuple(user.email for user in SEED_USERS if user.role is Role.SUPPORT)

    plans = [
        _plan_single_ticket(
            ticket=ticket,
            lifecycle=lifecycle,
            reporter_email=reporter_email,
            support_emails=support_emails,
            anchor=anchor,
            rng=rng,
        )
        for ticket, lifecycle, reporter_email in zip(
            shuffled_tickets,
            _LIFECYCLE_SLOTS,
            reporter_slots,
            strict=True,
        )
    ]

    plans.sort(key=lambda plan: (plan.created_at, plan.ticket.title))
    return tuple(plans)


def _cli_settings() -> Settings:
    return Settings(session_secret=SecretStr("seed-cli-placeholder"))


def _resolve_reference_time(reference_time: datetime | None) -> datetime:
    resolved = reference_time or utc_now()
    if resolved.tzinfo is None:
        raise ValueError("Seed reference_time must be timezone-aware")

    return resolved.astimezone(UTC).replace(microsecond=0)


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
    payload = NewTicket(
        title=plan.ticket.title,
        description=plan.ticket.description,
        category=plan.ticket.category,
        priority=plan.ticket.priority,
    )
    ticket = await tickets.create(payload, reporter.id, plan.created_at)
    events = 1

    if plan.edit_step is not None:
        await _apply_seed_edit(tickets, ticket.id, plan.edit_step, reporter.id)
        events += 1

    for step in plan.transitions:
        actor = users_by_email[step.actor_email]
        await _apply_seed_transition(tickets, ticket.id, step, actor.id)
        events += 1

    return events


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


def _reporter_email_slots(rng: random.Random) -> list[str]:
    other_employees = [
        user.email
        for user in SEED_USERS
        if user.role is Role.EMPLOYEE and user.email != DEMO_EMPLOYEE_EMAIL
    ]
    support_agents = [user.email for user in SEED_USERS if user.role is Role.SUPPORT]

    remaining_pool = other_employees * 9 + support_agents
    rng.shuffle(remaining_pool)

    demo_indices = {2, 7, 12, 17, 22, 27, 32, 37, 42, 47, 52, 57}
    slots: list[str] = []
    remaining_cursor = 0

    for index in range(len(_LIFECYCLE_SLOTS)):
        if index in demo_indices:
            slots.append(DEMO_EMPLOYEE_EMAIL)
        else:
            slots.append(remaining_pool[remaining_cursor])
            remaining_cursor += 1

    return slots


def _plan_single_ticket(
    *,
    ticket: SeedTicket,
    lifecycle: LifecyclePath,
    reporter_email: str,
    support_emails: Sequence[str],
    anchor: datetime,
    rng: random.Random,
) -> TicketPlan:
    edit_delta = _edit_delta(rng) if ticket.edit is not None else None
    effective_priority = (
        ticket.edit.priority
        if ticket.edit is not None and ticket.edit.priority is not None
        else ticket.priority
    )
    move_targets = _LIFECYCLE_MOVES[lifecycle]
    transition_deltas = _transition_deltas(move_targets, effective_priority, rng)

    total_span = (edit_delta or timedelta()) + sum(transition_deltas, timedelta())
    created_at = _pick_created_at(lifecycle, total_span, anchor, rng)

    cursor = created_at
    edit_step: PlannedEdit | None = None
    if ticket.edit is not None and edit_delta is not None:
        cursor = cursor + edit_delta
        edit_step = PlannedEdit(edit=ticket.edit, occurred_at=cursor)

    transitions = _build_transitions(move_targets, transition_deltas, cursor, support_emails, rng)

    return TicketPlan(
        ticket=ticket,
        reporter_email=reporter_email,
        created_at=created_at,
        edit_step=edit_step,
        transitions=transitions,
    )


def _edit_delta(rng: random.Random) -> timedelta:
    return timedelta(minutes=rng.randint(15, 180))


def _transition_deltas(
    targets: Sequence[TicketStatus],
    priority: Priority,
    rng: random.Random,
) -> list[timedelta]:
    deltas: list[timedelta] = []
    current = TicketStatus.OPEN
    reopened = False

    for target in targets:
        if current is TicketStatus.OPEN and target is TicketStatus.IN_PROGRESS:
            low, high = _CLAIM_HOURS_BY_PRIORITY[priority]
        elif current is TicketStatus.IN_PROGRESS and target is TicketStatus.RESOLVED:
            low, high = (4.0, 36.0) if reopened else _RESOLVE_HOURS_BY_PRIORITY[priority]
        elif current is TicketStatus.RESOLVED and target is TicketStatus.IN_PROGRESS:
            reopened = True
            low, high = (3.0, 48.0)
        else:
            low, high = (6.0, 72.0)

        deltas.append(_random_duration(low, high, rng))
        current = target

    return deltas


def _random_duration(min_hours: float, max_hours: float, rng: random.Random) -> timedelta:
    minutes = rng.randint(int(min_hours * 60), int(max_hours * 60))
    return timedelta(minutes=minutes)


def _pick_created_at(
    lifecycle: LifecyclePath,
    total_span: timedelta,
    anchor: datetime,
    rng: random.Random,
) -> datetime:
    earliest = anchor - timedelta(days=SEED_WINDOW_DAYS)
    latest = anchor - total_span - _TIMELINE_END_MARGIN

    min_age_hours, max_age_hours = _AGE_BAND_HOURS[lifecycle]
    band_start = max(earliest, anchor - timedelta(hours=max_age_hours))
    band_end = min(latest, anchor - timedelta(hours=min_age_hours))

    if band_start >= band_end:
        band_start = earliest
        band_end = latest

    span_seconds = int((band_end - band_start).total_seconds())
    offset_seconds = rng.randint(0, max(span_seconds, 0))
    return band_start + timedelta(seconds=offset_seconds)


def _build_transitions(
    targets: Sequence[TicketStatus],
    deltas: Sequence[timedelta],
    start_time: datetime,
    support_emails: Sequence[str],
    rng: random.Random,
) -> tuple[PlannedTransition, ...]:
    transitions: list[PlannedTransition] = []
    cursor = start_time
    current = TicketStatus.OPEN
    assignee_email: str | None = None

    for target, delta in zip(targets, deltas, strict=True):
        cursor = cursor + delta
        actor_email = _pick_transition_actor(current, target, assignee_email, support_emails, rng)
        if current is TicketStatus.OPEN and target is TicketStatus.IN_PROGRESS:
            assignee_email = actor_email

        transitions.append(
            PlannedTransition(
                to_status=target,
                actor_email=actor_email,
                occurred_at=cursor,
            )
        )
        current = target

    return tuple(transitions)


def _pick_transition_actor(
    current: TicketStatus,
    target: TicketStatus,
    assignee_email: str | None,
    support_emails: Sequence[str],
    rng: random.Random,
) -> str:
    if current is TicketStatus.OPEN and target is TicketStatus.IN_PROGRESS:
        return rng.choice(support_emails)

    if current is TicketStatus.IN_PROGRESS and target is TicketStatus.RESOLVED:
        if assignee_email is not None and rng.random() < 0.85:
            return assignee_email
        return rng.choice(support_emails)

    if current is TicketStatus.RESOLVED and target is TicketStatus.IN_PROGRESS:
        peers = [email for email in support_emails if email != assignee_email]
        if peers and rng.random() < 0.5:
            return rng.choice(peers)
        return assignee_email or rng.choice(support_emails)

    return rng.choice(support_emails)
