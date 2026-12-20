import asyncio
import os
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from helpdesk.core.database import Database, open_database
from helpdesk.core.security import Role
from helpdesk.core.settings import Settings
from helpdesk.features.auth.models import User
from helpdesk.features.auth.service import DEMO_EMPLOYEE_EMAIL, DEMO_SUPPORT_EMAIL
from helpdesk.features.tickets import workflow
from helpdesk.features.tickets.models import (
    Category,
    Priority,
    Ticket,
    TicketEvent,
    TicketEventType,
    TicketStatus,
)
from helpdesk.main import create_app
from helpdesk.seed import SEED_WINDOW_DAYS, SeedResult, seed_database, seed_session
from helpdesk.startup import migrate_database
from tests.support.builders import DEFAULT_USER_PASSWORD, persist_user

FIXED_ANCHOR = datetime(2026, 12, 20, 15, 0, 0, tzinfo=UTC)
ALLOWED_MOVES = {(move.from_status, move.to_status) for move in workflow.MOVES}


async def test_seed_populates_empty_database_with_expected_counts_and_full_coverage(
    database: Database,
) -> None:
    async with database.session_factory() as session:
        result = await seed_session(session, reference_time=FIXED_ANCHOR)

    assert result.seeded is True
    assert result.users == 9
    assert result.tickets == 60
    assert result.events > 60

    users, tickets = await _load_seeded_state(database)

    employees = [user for user in users if user.role is Role.EMPLOYEE]
    support_agents = [user for user in users if user.role is Role.SUPPORT]
    assert len(employees) == 6
    assert len(support_agents) == 3
    assert len(tickets) == 60

    assert {ticket.status for ticket in tickets} == set(TicketStatus)
    assert {ticket.category for ticket in tickets} == set(Category)
    assert {ticket.priority for ticket in tickets} == set(Priority)

    window_start = FIXED_ANCHOR - timedelta(days=SEED_WINDOW_DAYS)
    created_times = [ticket.created_at for ticket in tickets]
    assert created_times == sorted(created_times)
    assert all(
        ticket.created_at.tzinfo is UTC and window_start <= ticket.created_at <= FIXED_ANCHOR
        for ticket in tickets
    )

    demo_employee_tickets = [
        ticket for ticket in tickets if ticket.reporter.email == DEMO_EMPLOYEE_EMAIL
    ]
    assert {ticket.status for ticket in demo_employee_tickets} == set(TicketStatus)


async def test_seed_creates_demo_accounts_that_sign_in_only_via_demo_mode(
    migrated_settings: Settings,
) -> None:
    demo_settings = migrated_settings.model_copy(update={"demo_mode": True})
    await seed_database(demo_settings, reference_time=FIXED_ANCHOR)

    application = create_app(demo_settings)
    try:
        database = application.state.database
        assert isinstance(database, Database)
        users, _ = await _load_seeded_state(database)

        users_by_email = {user.email: user for user in users}
        assert users_by_email[DEMO_EMPLOYEE_EMAIL].role is Role.EMPLOYEE
        assert users_by_email[DEMO_SUPPORT_EMAIL].role is Role.SUPPORT
        assert all(user.password_hash.startswith("$argon2id$") for user in users)
        assert len({user.password_hash for user in users}) == len(users)

        async with AsyncClient(
            transport=ASGITransport(app=application),
            base_url="http://testserver",
            headers={"Origin": demo_settings.frontend_origin},
        ) as client:
            password_attempt = await client.post(
                "/api/v1/auth/login",
                json={"email": DEMO_EMPLOYEE_EMAIL, "password": DEFAULT_USER_PASSWORD},
            )
            employee_demo = await client.post(
                "/api/v1/auth/demo-sign-in",
                json={"role": Role.EMPLOYEE},
            )
            support_demo = await client.post(
                "/api/v1/auth/demo-sign-in",
                json={"role": Role.SUPPORT},
            )
    finally:
        db = application.state.database
        if isinstance(db, Database):
            await db.dispose()

    assert password_attempt.status_code == 401
    assert employee_demo.status_code == 200
    assert employee_demo.json()["email"] == DEMO_EMPLOYEE_EMAIL
    assert support_demo.status_code == 200
    assert support_demo.json()["email"] == DEMO_SUPPORT_EMAIL


async def test_seed_histories_follow_workflow_moves_and_assignment_rules(
    database: Database,
) -> None:
    async with database.session_factory() as session:
        await seed_session(session, reference_time=FIXED_ANCHOR)

    _, tickets = await _load_seeded_state(database)

    reopened_count = 0
    edited_open_count = 0
    edited_transitioned_count = 0

    for ticket in tickets:
        assert ticket.events
        assert ticket.version == len(ticket.events)
        assert ticket.updated_at == ticket.events[-1].occurred_at

        first_event = ticket.events[0]
        assert first_event.type is TicketEventType.CREATED
        assert first_event.from_status is None
        assert first_event.to_status is TicketStatus.OPEN
        assert first_event.actor_id == ticket.reporter_id
        assert first_event.occurred_at == ticket.created_at

        current_status = TicketStatus.OPEN
        claimed_by: int | None = None
        previous_time = first_event.occurred_at
        was_edited = False

        for event in ticket.events[1:]:
            assert event.occurred_at.tzinfo is UTC
            assert previous_time < event.occurred_at <= FIXED_ANCHOR
            previous_time = event.occurred_at

            if event.type is TicketEventType.EDITED:
                assert current_status is TicketStatus.OPEN
                assert event.from_status is TicketStatus.OPEN
                assert event.to_status is TicketStatus.OPEN
                assert event.actor_id == ticket.reporter_id
                was_edited = True
                continue

            assert event.type is TicketEventType.STATUS_CHANGED
            assert event.from_status is current_status
            assert (event.from_status, event.to_status) in ALLOWED_MOVES
            assert event.actor.role is Role.SUPPORT

            if (
                event.from_status is TicketStatus.OPEN
                and event.to_status is TicketStatus.IN_PROGRESS
            ):
                claimed_by = event.actor_id
            if (
                event.from_status is TicketStatus.RESOLVED
                and event.to_status is TicketStatus.IN_PROGRESS
            ):
                reopened_count += 1

            current_status = event.to_status

        assert current_status is ticket.status
        assert ticket.assignee_id == claimed_by
        if was_edited:
            if ticket.status is TicketStatus.OPEN:
                edited_open_count += 1
            else:
                edited_transitioned_count += 1

    assert reopened_count >= 5
    assert edited_open_count >= 1
    assert edited_transitioned_count >= 1


async def test_running_seed_twice_changes_nothing(database: Database) -> None:
    async with database.session_factory() as session:
        first_result = await seed_session(session, reference_time=FIXED_ANCHOR)

    first_snapshot = await _database_snapshot(database)

    async with database.session_factory() as session:
        second_result = await seed_session(session, reference_time=FIXED_ANCHOR)

    second_snapshot = await _database_snapshot(database)

    assert first_result.seeded is True
    assert second_result == SeedResult(seeded=False, users=0, tickets=0, events=0)
    assert second_snapshot == first_snapshot


async def test_seed_skips_database_when_any_user_already_exists(database: Database) -> None:
    await persist_user(database, email="existing@helpdesk.example", name="Existing User")

    async with database.session_factory() as session:
        result = await seed_session(session, reference_time=FIXED_ANCHOR)

    users, tickets = await _load_seeded_state(database)

    assert result == SeedResult(seeded=False, users=0, tickets=0, events=0)
    assert [user.email for user in users] == ["existing@helpdesk.example"]
    assert tickets == []


async def test_seed_produces_identical_dataset_across_two_empty_databases(tmp_path: Path) -> None:
    first_settings = Settings(
        database_path=tmp_path / "first.db",
        session_secret=SecretStr("test-session-secret-at-least-32-bytes"),
    )
    second_settings = Settings(
        database_path=tmp_path / "second.db",
        session_secret=SecretStr("test-session-secret-at-least-32-bytes"),
    )
    await asyncio.to_thread(migrate_database, first_settings)
    await asyncio.to_thread(migrate_database, second_settings)

    await seed_database(first_settings, reference_time=FIXED_ANCHOR)
    await seed_database(second_settings, reference_time=FIXED_ANCHOR)

    first_db = open_database(first_settings.database_url)
    second_db = open_database(second_settings.database_url)
    try:
        first_snapshot = await _database_snapshot(first_db)
        second_snapshot = await _database_snapshot(second_db)
    finally:
        await first_db.dispose()
        await second_db.dispose()

    assert first_snapshot == second_snapshot


async def test_seed_cli_module_populates_empty_database_via_python_m(
    migrated_settings: Settings,
) -> None:
    env = {key: value for key, value in os.environ.items() if not key.startswith("HELPDESK_")}
    env["HELPDESK_DATABASE_PATH"] = str(migrated_settings.database_path)

    process = await asyncio.create_subprocess_exec(
        sys.executable,
        "-m",
        "helpdesk.seed",
        env=env,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    _, stderr = await process.communicate()

    assert process.returncode == 0, stderr.decode()

    db = open_database(migrated_settings.database_url)
    try:
        users, tickets = await _load_seeded_state(db)
    finally:
        await db.dispose()

    assert len(users) == 9
    assert len(tickets) == 60


async def _load_seeded_state(database: Database) -> tuple[list[User], list[Ticket]]:
    async with database.session_factory() as session:
        users = list((await session.execute(select(User).order_by(User.id))).scalars())
        tickets = list(
            (
                await session.execute(
                    select(Ticket)
                    .options(
                        selectinload(Ticket.reporter),
                        selectinload(Ticket.assignee),
                        selectinload(Ticket.events).selectinload(TicketEvent.actor),
                    )
                    .order_by(Ticket.id)
                )
            ).scalars()
        )

    return users, tickets


async def _database_snapshot(
    database: Database,
) -> tuple[tuple[tuple[object, ...], ...], ...]:
    users, tickets = await _load_seeded_state(database)

    user_rows: tuple[tuple[object, ...], ...] = tuple(
        (user.id, user.email, user.name, user.role, user.created_at) for user in users
    )
    ticket_rows: tuple[tuple[object, ...], ...] = tuple(
        (
            ticket.id,
            ticket.title,
            ticket.description,
            ticket.category,
            ticket.priority,
            ticket.status,
            ticket.reporter_id,
            ticket.assignee_id,
            ticket.version,
            ticket.created_at,
            ticket.updated_at,
        )
        for ticket in tickets
    )
    event_rows: tuple[tuple[object, ...], ...] = tuple(
        (
            event.id,
            event.ticket_id,
            event.type,
            event.from_status,
            event.to_status,
            event.actor_id,
            event.occurred_at,
        )
        for ticket in tickets
        for event in ticket.events
    )

    return (user_rows, ticket_rows, event_rows)
