import pytest
from httpx import AsyncClient

from helpdesk.core.database import Database
from helpdesk.core.problem_details import PROBLEM_MEDIA_TYPE
from helpdesk.core.security import Role
from helpdesk.core.settings import Settings
from helpdesk.features.tickets.models import Category, Priority, TicketStatus
from tests.support.builders import persist_ticket, persist_user, session_headers


async def test_search_matches_title_and_description_case_insensitively(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)
    headers = session_headers(agent, migrated_settings)

    title_match = await persist_ticket(
        database,
        reporter=reporter,
        title="VPN drops every ten minutes",
        description="Cannot stay connected from home.",
    )
    description_match = await persist_ticket(
        database,
        reporter=reporter,
        title="Conference room display",
        description="Projector blinks AMBER when powered on.",
    )
    await persist_ticket(
        database,
        reporter=reporter,
        title="Chair armrest loose",
        description="Desk 4B on the third floor.",
    )

    by_title = await client.get("/api/v1/tickets", params={"search": "vpn"}, headers=headers)
    by_description = await client.get(
        "/api/v1/tickets",
        params={"search": "amber"},
        headers=headers,
    )
    by_uppercase = await client.get(
        "/api/v1/tickets",
        params={"search": "  DROPS  "},
        headers=headers,
    )

    assert by_title.status_code == 200
    assert [item["id"] for item in by_title.json()["items"]] == [title_match.id]

    assert by_description.status_code == 200
    assert [item["id"] for item in by_description.json()["items"]] == [description_match.id]

    assert by_uppercase.status_code == 200
    assert [item["id"] for item in by_uppercase.json()["items"]] == [title_match.id]


@pytest.mark.parametrize(
    ("search_term", "matching_title"),
    [
        ("%", "Disk usage at 95% on build host"),
        ("_", "Rename file_export_job config"),
        ("\\", r"Network path \\files\shared fails"),
    ],
)
async def test_search_escapes_like_wildcards_and_escape_character(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
    search_term: str,
    matching_title: str,
) -> None:
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)

    matching = await persist_ticket(
        database,
        reporter=reporter,
        title=matching_title,
        description="Literal character check.",
    )
    await persist_ticket(
        database,
        reporter=reporter,
        title="Ordinary keyboard issue",
        description="No special characters here.",
    )

    response = await client.get(
        "/api/v1/tickets",
        params={"search": search_term},
        headers=session_headers(agent, migrated_settings),
    )

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert [item["id"] for item in body["items"]] == [matching.id]


async def test_search_matches_exact_ticket_id_with_or_without_hash_prefix(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)
    headers = session_headers(agent, migrated_settings)

    target = await persist_ticket(
        database,
        reporter=reporter,
        title="Badge reader unresponsive",
        description="Lobby turnstile does not beep.",
    )
    await persist_ticket(
        database,
        reporter=reporter,
        title="Printer jammed",
        description="Second floor hallway.",
    )

    plain_number = await client.get(
        "/api/v1/tickets",
        params={"search": str(target.id)},
        headers=headers,
    )
    hash_prefixed = await client.get(
        "/api/v1/tickets",
        params={"search": f"#{target.id}"},
        headers=headers,
    )
    huge_number = await client.get(
        "/api/v1/tickets",
        params={"search": "9" * 50},
        headers=headers,
    )

    assert plain_number.status_code == 200
    assert [item["id"] for item in plain_number.json()["items"]] == [target.id]

    assert hash_prefixed.status_code == 200
    assert [item["id"] for item in hash_prefixed.json()["items"]] == [target.id]

    assert huge_number.status_code == 200
    assert huge_number.json()["items"] == []
    assert huge_number.json()["total"] == 0


async def test_search_combines_with_filters_and_total_reflects_filtered_rows(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)
    headers = session_headers(agent, migrated_settings)

    first = await persist_ticket(
        database,
        reporter=reporter,
        title="VPN timeout on laptop",
        status=TicketStatus.OPEN,
        category=Category.IT,
        priority=Priority.HIGH,
    )
    second = await persist_ticket(
        database,
        reporter=reporter,
        title="VPN certificate expired",
        status=TicketStatus.OPEN,
        category=Category.IT,
        priority=Priority.URGENT,
    )
    third = await persist_ticket(
        database,
        reporter=reporter,
        title="VPN mobile client crashes",
        status=TicketStatus.OPEN,
        category=Category.IT,
        priority=Priority.MEDIUM,
    )
    await persist_ticket(
        database,
        reporter=reporter,
        title="VPN resolved issue",
        status=TicketStatus.RESOLVED,
        category=Category.IT,
        priority=Priority.HIGH,
        assignee=agent,
    )
    await persist_ticket(
        database,
        reporter=reporter,
        title="VPN policy question",
        status=TicketStatus.OPEN,
        category=Category.HR,
        priority=Priority.HIGH,
    )

    response = await client.get(
        "/api/v1/tickets",
        params={
            "search": "vpn",
            "status": "OPEN",
            "category": "IT",
            "sort": "priority",
            "order": "desc",
            "page": 1,
            "page_size": 2,
        },
        headers=headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 3
    assert [item["id"] for item in body["items"]] == [second.id, first.id]

    second_page = await client.get(
        "/api/v1/tickets",
        params={
            "search": "vpn",
            "status": "OPEN",
            "category": "IT",
            "sort": "priority",
            "order": "desc",
            "page": 2,
            "page_size": 2,
        },
        headers=headers,
    )

    assert second_page.status_code == 200
    assert second_page.json()["total"] == 3
    assert [item["id"] for item in second_page.json()["items"]] == [third.id]


async def test_employee_cannot_see_another_employees_ticket_through_search(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    alice = await persist_user(database, role=Role.EMPLOYEE, name="Alice Chen")
    bob = await persist_user(database, role=Role.EMPLOYEE, name="Bob Martins")

    alice_ticket = await persist_ticket(
        database,
        reporter=alice,
        title="Shared printer jams",
        description="Alice reported this.",
    )
    bob_ticket = await persist_ticket(
        database,
        reporter=bob,
        title="Shared printer toner empty",
        description="Secret salary adjustment note.",
    )

    alice_headers = session_headers(alice, migrated_settings)

    by_shared_text = await client.get(
        "/api/v1/tickets",
        params={"search": "printer"},
        headers=alice_headers,
    )
    by_bob_description = await client.get(
        "/api/v1/tickets",
        params={"search": "salary"},
        headers=alice_headers,
    )
    by_bob_id = await client.get(
        "/api/v1/tickets",
        params={"search": f"#{bob_ticket.id}"},
        headers=alice_headers,
    )

    assert by_shared_text.status_code == 200
    assert by_shared_text.json()["total"] == 1
    assert [item["id"] for item in by_shared_text.json()["items"]] == [alice_ticket.id]

    assert by_bob_description.status_code == 200
    assert by_bob_description.json()["total"] == 0
    assert by_bob_description.json()["items"] == []

    assert by_bob_id.status_code == 200
    assert by_bob_id.json()["total"] == 0
    assert by_bob_id.json()["items"] == []


async def test_blank_search_returns_all_tickets_and_oversized_search_returns_422(
    migrated_settings: Settings,
    database: Database,
    client: AsyncClient,
) -> None:
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)
    headers = session_headers(agent, migrated_settings)

    ticket = await persist_ticket(database, reporter=reporter, title="Monitor flickers")

    empty = await client.get("/api/v1/tickets", params={"search": ""}, headers=headers)
    blank = await client.get("/api/v1/tickets", params={"search": "   "}, headers=headers)
    too_long = await client.get("/api/v1/tickets", params={"search": "x" * 101}, headers=headers)

    assert empty.status_code == 200
    assert empty.json()["total"] == 1
    assert [item["id"] for item in empty.json()["items"]] == [ticket.id]

    assert blank.status_code == 200
    assert blank.json()["total"] == 1
    assert [item["id"] for item in blank.json()["items"]] == [ticket.id]

    assert too_long.status_code == 422
    assert too_long.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert too_long.json()["type"] == "/problems/validation-error"
    assert too_long.json()["errors"][0]["field"] == "search"
