from httpx import AsyncClient

from helpdesk.core.database import Database
from helpdesk.core.problem_details import PROBLEM_MEDIA_TYPE
from helpdesk.core.security import Role
from helpdesk.core.settings import Settings
from tests.support.builders import persist_ticket, persist_user, session_headers

BEYOND_SQLITE_INTEGER = 2**63


async def test_ticket_id_beyond_the_integer_range_is_a_validation_problem(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    agent = await persist_user(database, role=Role.SUPPORT)

    response = await client.get(
        f"/api/v1/tickets/{BEYOND_SQLITE_INTEGER}",
        headers=session_headers(agent, migrated_settings),
    )

    assert response.status_code == 422
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE


async def test_page_beyond_the_integer_range_is_a_validation_problem(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    agent = await persist_user(database, role=Role.SUPPORT)

    response = await client.get(
        "/api/v1/tickets",
        params={"page": BEYOND_SQLITE_INTEGER},
        headers=session_headers(agent, migrated_settings),
    )

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "page"


async def test_version_beyond_the_integer_range_is_a_validation_problem(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    agent = await persist_user(database, role=Role.SUPPORT)
    ticket = await persist_ticket(database, reporter=agent)

    response = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        json={"to_status": "IN_PROGRESS", "version": BEYOND_SQLITE_INTEGER},
        headers={
            **session_headers(agent, migrated_settings),
            "Origin": migrated_settings.frontend_origin,
        },
    )

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "version"


async def test_json_string_with_invalid_utf8_is_a_bad_request_problem(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    employee = await persist_user(database, role=Role.EMPLOYEE)

    response = await client.post(
        "/api/v1/tickets",
        content=b'{"title": "\xff"}',
        headers={
            **session_headers(employee, migrated_settings),
            "Origin": migrated_settings.frontend_origin,
            "Content-Type": "application/json",
        },
    )

    assert response.status_code == 400
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert response.json()["type"] == "/problems/bad-request"
