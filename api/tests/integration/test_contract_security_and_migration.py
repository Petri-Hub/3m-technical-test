from datetime import UTC, datetime

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError, InvalidRequestError

from helpdesk.core.database import Database, open_database, write_transaction
from helpdesk.core.errors import PROBLEM_MEDIA_TYPE
from helpdesk.core.security import (
    SESSION_COOKIE_NAME,
    Principal,
    Role,
    create_session_token,
)
from helpdesk.core.settings import Settings
from helpdesk.features.auth.models import User
from helpdesk.features.tickets.models import (
    Category,
    Priority,
    Ticket,
    TicketEvent,
    TicketEventType,
    TicketStatus,
)

EXPECTED_OPERATIONS: dict[tuple[str, str], str] = {
    ("get", "/health"): "health",
    ("post", "/api/v1/auth/register"): "register",
    ("post", "/api/v1/auth/login"): "signIn",
    ("post", "/api/v1/auth/logout"): "signOut",
    ("get", "/api/v1/auth/me"): "getCurrentUser",
    ("post", "/api/v1/auth/demo-sign-in"): "demoSignIn",
    ("get", "/api/v1/tickets"): "listTickets",
    ("post", "/api/v1/tickets"): "createTicket",
    ("get", "/api/v1/tickets/{ticket_id}"): "getTicket",
    ("patch", "/api/v1/tickets/{ticket_id}"): "editTicket",
    ("post", "/api/v1/tickets/{ticket_id}/transitions"): "transitionTicket",
    ("get", "/api/v1/events"): "streamTicketEvents",
}


def test_every_route_appears_in_contract_with_its_operation_id(app: FastAPI) -> None:
    openapi = app.openapi()
    paths = openapi["paths"]

    for (method, path), operation_id in EXPECTED_OPERATIONS.items():
        assert path in paths
        assert paths[path][method]["operationId"] == operation_id

    events_response = paths["/api/v1/events"]["get"]["responses"]["200"]
    assert "text/event-stream" in events_response["content"]


async def test_stubbed_route_returns_not_implemented_problem_details(
    client: AsyncClient,
    settings: Settings,
) -> None:
    token = create_session_token(Principal(user_id=1, role=Role.EMPLOYEE), settings)
    client.cookies.set(SESSION_COOKIE_NAME, token)

    response = await client.get("/api/v1/events")

    assert response.status_code == 501
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert response.json() == {
        "type": "/problems/not-implemented",
        "title": "Not implemented",
        "status": 501,
    }


async def test_missing_session_cookie_returns_unauthenticated_problem_details(
    client: AsyncClient,
) -> None:
    response = await client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == "/problems/unauthenticated"
    assert body["status"] == 401


async def test_require_support_refuses_employee_with_forbidden_problem_details(
    client: AsyncClient,
    settings: Settings,
) -> None:
    employee_token = create_session_token(Principal(user_id=10, role=Role.EMPLOYEE), settings)
    client.cookies.set(SESSION_COOKIE_NAME, employee_token)

    response = await client.post(
        "/api/v1/tickets/1/transitions",
        json={"to_status": "IN_PROGRESS", "version": 1},
    )

    assert response.status_code == 403
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == "/problems/forbidden"
    assert body["status"] == 403


async def test_support_agent_cookie_passes_authorization_to_transition_route(
    migrated_settings: Settings,
    client: AsyncClient,
) -> None:
    support_token = create_session_token(
        Principal(user_id=2, role=Role.SUPPORT),
        migrated_settings,
    )
    client.cookies.set(SESSION_COOKIE_NAME, support_token)

    response = await client.post(
        "/api/v1/tickets/1/transitions",
        json={"to_status": "IN_PROGRESS", "version": 1},
    )

    assert response.status_code == 404
    assert response.json()["type"] == "/problems/not-found"


async def test_initial_migration_creates_tables_and_indexes(
    migrated_settings: Settings,
) -> None:
    database = open_database(migrated_settings.database_url)

    try:
        async with database.engine.connect() as connection:
            tables = await connection.run_sync(lambda sync: set(inspect(sync).get_table_names()))
            ticket_indexes = await connection.run_sync(
                lambda sync: {
                    index["name"]: tuple(index["column_names"])
                    for index in inspect(sync).get_indexes("tickets")
                }
            )
            event_indexes = await connection.run_sync(
                lambda sync: {
                    index["name"]: tuple(index["column_names"])
                    for index in inspect(sync).get_indexes("ticket_events")
                }
            )
    finally:
        await database.dispose()

    assert {"users", "tickets", "ticket_events"}.issubset(tables)
    assert ticket_indexes == {
        "ix_tickets_status_id": ("status", "id"),
        "ix_tickets_status_priority_id": ("status", "priority", "id"),
        "ix_tickets_priority_id": ("priority", "id"),
        "ix_tickets_reporter_id_id": ("reporter_id", "id"),
    }
    assert event_indexes == {
        "ix_ticket_events_ticket_id_id": ("ticket_id", "id"),
    }


async def test_user_email_is_unique_and_ticket_models_persist_ranks_and_utc(
    migrated_settings: Settings,
) -> None:
    database = open_database(migrated_settings.database_url)

    try:
        await _verify_unique_email(database)
        await _verify_ticket_storage(database)
    finally:
        await database.dispose()


async def _verify_unique_email(database: Database) -> None:
    async with database.session_factory() as session, write_transaction(session):
        session.add(
            User(
                email="reporter@example.com",
                name="Sample Reporter",
                password_hash="argon2-placeholder",
                role=Role.EMPLOYEE,
            )
        )

    with pytest.raises(IntegrityError):
        async with database.session_factory() as session, write_transaction(session):
            session.add(
                User(
                    email="reporter@example.com",
                    name="Duplicate Reporter",
                    password_hash="argon2-placeholder",
                    role=Role.EMPLOYEE,
                )
            )


async def _verify_ticket_storage(database: Database) -> None:
    recorded_at = datetime(2026, 12, 20, 12, 0, 0, tzinfo=UTC)

    async with database.session_factory() as session, write_transaction(session):
        reporter_id = int(
            (await session.execute(text("SELECT id FROM users LIMIT 1"))).scalar_one()
        )
        ticket = Ticket(
            title="VPN drops every ten minutes",
            description="Disconnects on office Wi-Fi.",
            category=Category.IT,
            priority=Priority.URGENT,
            reporter_id=reporter_id,
            created_at=recorded_at,
            updated_at=recorded_at,
        )
        session.add(ticket)
        await session.flush()

        session.add(
            TicketEvent(
                ticket_id=ticket.id,
                type=TicketEventType.CREATED,
                from_status=None,
                to_status=TicketStatus.OPEN,
                actor_id=reporter_id,
                occurred_at=recorded_at,
            )
        )
        ticket_id = ticket.id

    async with database.session_factory() as session:
        raw_priority = (
            await session.execute(
                text("SELECT priority FROM tickets WHERE id = :ticket_id"),
                {"ticket_id": ticket_id},
            )
        ).scalar_one()
        loaded = await session.get(Ticket, ticket_id)

        assert raw_priority == 4
        assert loaded is not None
        assert loaded.priority is Priority.URGENT
        assert loaded.status is TicketStatus.OPEN
        assert loaded.version == 1
        assert loaded.created_at == recorded_at
        assert loaded.created_at.tzinfo is UTC

        with pytest.raises(InvalidRequestError):
            _ = loaded.reporter
