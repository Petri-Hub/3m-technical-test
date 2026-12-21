import asyncio
from datetime import UTC, datetime

import pytest
import time_machine
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from helpdesk.core.database import Database
from helpdesk.core.problem_details import PROBLEM_MEDIA_TYPE
from helpdesk.core.security import Role
from helpdesk.core.settings import Settings
from helpdesk.features.tickets.models import (
    Category,
    Priority,
    TicketEvent,
    TicketStatus,
)
from tests.support.builders import persist_ticket, persist_user, session_headers


def _database_from(app: FastAPI) -> Database:
    database = app.state.database
    assert isinstance(database, Database)
    return database


async def test_employee_can_create_ticket_and_view_initial_history(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    created_at = datetime(2026, 12, 20, 14, 0, 0, tzinfo=UTC)

    with time_machine.travel(created_at, tick=False):
        response = await client.post(
            "/api/v1/tickets",
            headers=session_headers(reporter, migrated_settings),
            json={
                "title": "  VPN drops every ten minutes  ",
                "description": "Disconnects on office Wi-Fi.",
                "category": "IT",
                "priority": "HIGH",
            },
        )

    assert response.status_code == 201
    body = response.json()
    assert body["id"] >= 1
    assert body["title"] == "VPN drops every ten minutes"
    assert body["description"] == "Disconnects on office Wi-Fi."
    assert body["category"] == "IT"
    assert body["priority"] == "HIGH"
    assert body["status"] == "OPEN"
    assert body["reporter"] == {"id": reporter.id, "name": "Jordan Lee"}
    assert body["assignee"] is None
    assert body["version"] == 1
    assert len(body["history"]) == 1
    assert body["history"][0]["type"] == "CREATED"
    assert body["history"][0]["from_status"] is None
    assert body["history"][0]["to_status"] == "OPEN"
    assert body["history"][0]["actor"] == {"id": reporter.id, "name": "Jordan Lee"}


async def test_support_agent_can_create_ticket_and_becomes_reporter(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")

    response = await client.post(
        "/api/v1/tickets",
        headers=session_headers(agent, migrated_settings),
        json={
            "title": "Badge reader at main door is slow",
            "description": "Takes ten seconds to unlock.",
            "category": "FACILITIES",
            "priority": "LOW",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["reporter"] == {"id": agent.id, "name": "Morgan Silva"}
    assert body["status"] == "OPEN"


async def test_ticket_detail_returns_not_found_for_missing_ticket_and_forbids_other_employees(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    owner = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    other_employee = await persist_user(database, role=Role.EMPLOYEE, name="Casey Patel")
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")
    ticket = await persist_ticket(database, reporter=owner, title="Printer jammed on floor 2")

    missing = await client.get(
        "/api/v1/tickets/99999",
        headers=session_headers(agent, migrated_settings),
    )
    forbidden = await client.get(
        f"/api/v1/tickets/{ticket.id}",
        headers=session_headers(other_employee, migrated_settings),
    )
    owner_view = await client.get(
        f"/api/v1/tickets/{ticket.id}",
        headers=session_headers(owner, migrated_settings),
    )
    agent_view = await client.get(
        f"/api/v1/tickets/{ticket.id}",
        headers=session_headers(agent, migrated_settings),
    )

    assert missing.status_code == 404
    assert missing.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert missing.json()["type"] == "/problems/not-found"

    assert forbidden.status_code == 403
    assert forbidden.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert forbidden.json()["type"] == "/problems/forbidden"

    assert owner_view.status_code == 200
    assert owner_view.json()["id"] == ticket.id
    assert len(owner_view.json()["history"]) == 1

    assert agent_view.status_code == 200
    assert agent_view.json()["reporter"] == {"id": owner.id, "name": "Jordan Lee"}


async def test_list_scopes_employees_to_own_tickets_while_support_sees_all(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    alice = await persist_user(database, role=Role.EMPLOYEE, name="Alice Chen")
    bob = await persist_user(database, role=Role.EMPLOYEE, name="Bob Martins")
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")

    alice_ticket = await persist_ticket(database, reporter=alice, title="Laptop charger sparks")
    await persist_ticket(database, reporter=bob, title="Chair armrest loose")

    alice_response = await client.get(
        "/api/v1/tickets",
        headers=session_headers(alice, migrated_settings),
    )
    agent_response = await client.get(
        "/api/v1/tickets",
        headers=session_headers(agent, migrated_settings),
    )

    assert alice_response.status_code == 200
    assert alice_response.json()["total"] == 1
    assert [item["id"] for item in alice_response.json()["items"]] == [alice_ticket.id]

    assert agent_response.status_code == 200
    assert agent_response.json()["total"] == 2
    assert len(agent_response.json()["items"]) == 2


async def test_list_filters_apply_or_within_each_filter_and_and_across_filters(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)

    t1 = await persist_ticket(
        database,
        reporter=reporter,
        status=TicketStatus.OPEN,
        category=Category.IT,
        priority=Priority.URGENT,
    )
    t2 = await persist_ticket(
        database,
        reporter=reporter,
        status=TicketStatus.IN_PROGRESS,
        category=Category.IT,
        priority=Priority.HIGH,
        assignee=agent,
    )
    await persist_ticket(
        database,
        reporter=reporter,
        status=TicketStatus.RESOLVED,
        category=Category.IT,
        priority=Priority.URGENT,
        assignee=agent,
    )
    await persist_ticket(
        database,
        reporter=reporter,
        status=TicketStatus.OPEN,
        category=Category.HR,
        priority=Priority.URGENT,
    )
    await persist_ticket(
        database,
        reporter=reporter,
        status=TicketStatus.OPEN,
        category=Category.IT,
        priority=Priority.LOW,
    )

    response = await client.get(
        "/api/v1/tickets",
        params=[
            ("status", "OPEN"),
            ("status", "IN_PROGRESS"),
            ("category", "IT"),
            ("priority", "URGENT"),
            ("priority", "HIGH"),
        ],
        headers=session_headers(agent, migrated_settings),
    )

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 2
    assert [item["id"] for item in body["items"]] == [t2.id, t1.id]


async def test_list_sorts_by_priority_rank_and_created_with_id_tiebreakers(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)

    low = await persist_ticket(database, reporter=reporter, priority=Priority.LOW)
    urgent_first = await persist_ticket(database, reporter=reporter, priority=Priority.URGENT)
    medium = await persist_ticket(database, reporter=reporter, priority=Priority.MEDIUM)
    high = await persist_ticket(database, reporter=reporter, priority=Priority.HIGH)
    urgent_second = await persist_ticket(database, reporter=reporter, priority=Priority.URGENT)

    headers = session_headers(agent, migrated_settings)

    priority_desc = await client.get(
        "/api/v1/tickets",
        params={"sort": "priority", "order": "desc"},
        headers=headers,
    )
    priority_asc = await client.get(
        "/api/v1/tickets",
        params={"sort": "priority", "order": "asc"},
        headers=headers,
    )
    created_asc = await client.get(
        "/api/v1/tickets",
        params={"sort": "created", "order": "asc"},
        headers=headers,
    )

    assert [item["id"] for item in priority_desc.json()["items"]] == [
        urgent_second.id,
        urgent_first.id,
        high.id,
        medium.id,
        low.id,
    ]
    assert [item["id"] for item in priority_asc.json()["items"]] == [
        low.id,
        medium.id,
        high.id,
        urgent_first.id,
        urgent_second.id,
    ]
    assert [item["id"] for item in created_asc.json()["items"]] == [
        low.id,
        urgent_first.id,
        medium.id,
        high.id,
        urgent_second.id,
    ]


async def test_list_pagination_is_deterministic_and_empty_past_last_page(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)
    headers = session_headers(agent, migrated_settings)

    created = [
        await persist_ticket(database, reporter=reporter, priority=Priority.MEDIUM)
        for _ in range(5)
    ]

    page_1_first = await client.get(
        "/api/v1/tickets",
        params={"page": 1, "page_size": 2},
        headers=headers,
    )
    page_1_second = await client.get(
        "/api/v1/tickets",
        params={"page": 1, "page_size": 2},
        headers=headers,
    )
    page_3 = await client.get(
        "/api/v1/tickets",
        params={"page": 3, "page_size": 2},
        headers=headers,
    )
    past_end = await client.get(
        "/api/v1/tickets",
        params={"page": 4, "page_size": 2},
        headers=headers,
    )
    invalid_page = await client.get(
        "/api/v1/tickets",
        params={"page": 0},
        headers=headers,
    )

    assert page_1_first.json() == page_1_second.json()
    assert page_1_first.json()["total"] == 5
    assert [item["id"] for item in page_1_first.json()["items"]] == [created[4].id, created[3].id]
    assert [item["id"] for item in page_3.json()["items"]] == [created[0].id]
    assert past_end.status_code == 200
    assert past_end.json() == {"items": [], "total": 5, "page": 4, "page_size": 2}
    assert invalid_page.status_code == 422
    assert invalid_page.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert invalid_page.json()["type"] == "/problems/validation-error"


async def test_reporter_can_edit_open_ticket_and_records_edited_event(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    ticket = await persist_ticket(
        database,
        reporter=reporter,
        title="Projector issue",
        description="Flickers.",
        category=Category.FACILITIES,
        priority=Priority.LOW,
    )
    headers = session_headers(reporter, migrated_settings)

    full_edit = await client.patch(
        f"/api/v1/tickets/{ticket.id}",
        headers=headers,
        json={
            "title": "Projector in room 3B blinks amber",
            "description": "Power light blinks amber after pressing switch.",
            "category": "OTHER",
            "priority": "HIGH",
            "version": 1,
        },
    )
    partial_edit = await client.patch(
        f"/api/v1/tickets/{ticket.id}",
        headers=headers,
        json={"priority": "URGENT", "version": 2},
    )

    assert full_edit.status_code == 200
    body = full_edit.json()
    assert body["title"] == "Projector in room 3B blinks amber"
    assert body["description"] == "Power light blinks amber after pressing switch."
    assert body["category"] == "OTHER"
    assert body["priority"] == "HIGH"
    assert body["version"] == 2
    assert [event["type"] for event in body["history"]] == ["CREATED", "EDITED"]
    assert body["history"][1]["from_status"] == "OPEN"
    assert body["history"][1]["to_status"] == "OPEN"
    assert body["history"][1]["actor"] == {"id": reporter.id, "name": "Jordan Lee"}

    assert partial_edit.status_code == 200
    partial_body = partial_edit.json()
    assert partial_body["title"] == "Projector in room 3B blinks amber"
    assert partial_body["priority"] == "URGENT"
    assert partial_body["version"] == 3


async def test_edit_enforces_reporter_ownership_open_status_and_version_conflict(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    other = await persist_user(database, role=Role.EMPLOYEE, name="Casey Patel")
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")
    ticket = await persist_ticket(database, reporter=reporter)

    reporter_headers = session_headers(reporter, migrated_settings)

    missing = await client.patch(
        "/api/v1/tickets/99999",
        headers=reporter_headers,
        json={"title": "Updated title", "version": 1},
    )
    other_employee = await client.patch(
        f"/api/v1/tickets/{ticket.id}",
        headers=session_headers(other, migrated_settings),
        json={"title": "Unauthorized edit", "version": 1},
    )
    support_not_reporter = await client.patch(
        f"/api/v1/tickets/{ticket.id}",
        headers=session_headers(agent, migrated_settings),
        json={"title": "Support edit", "version": 1},
    )

    first_edit = await client.patch(
        f"/api/v1/tickets/{ticket.id}",
        headers=reporter_headers,
        json={"title": "First valid edit", "version": 1},
    )
    stale_edit = await client.patch(
        f"/api/v1/tickets/{ticket.id}",
        headers=reporter_headers,
        json={"title": "Stale edit", "version": 1},
    )

    claim = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        headers=session_headers(agent, migrated_settings),
        json={"to_status": "IN_PROGRESS", "version": 2},
    )
    edit_after_claim = await client.patch(
        f"/api/v1/tickets/{ticket.id}",
        headers=reporter_headers,
        json={"title": "Too late to edit", "version": 3},
    )

    assert missing.status_code == 404
    assert missing.json()["type"] == "/problems/not-found"

    assert other_employee.status_code == 403
    assert other_employee.json()["type"] == "/problems/forbidden"

    assert support_not_reporter.status_code == 403
    assert support_not_reporter.json()["type"] == "/problems/forbidden"

    assert first_edit.status_code == 200
    assert stale_edit.status_code == 409
    assert stale_edit.headers["content-type"] == PROBLEM_MEDIA_TYPE
    stale_body = stale_edit.json()
    assert stale_body["type"] == "/problems/version-conflict"
    assert stale_body["current"]["version"] == 2
    assert stale_body["changed_by"] == {"id": reporter.id, "name": "Jordan Lee"}

    assert claim.status_code == 200
    assert edit_after_claim.status_code == 409
    assert edit_after_claim.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert edit_after_claim.json()["type"] == "/problems/ticket-not-editable"


async def test_stale_edit_after_claim_returns_version_conflict_naming_claimant(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")
    ticket = await persist_ticket(database, reporter=reporter, title="Original title")

    claim = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        headers=session_headers(agent, migrated_settings),
        json={"to_status": "IN_PROGRESS", "version": 1},
    )
    stale_edit = await client.patch(
        f"/api/v1/tickets/{ticket.id}",
        headers=session_headers(reporter, migrated_settings),
        json={"title": "Edited before knowing it was claimed", "version": 1},
    )

    assert claim.status_code == 200
    assert stale_edit.status_code == 409
    assert stale_edit.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = stale_edit.json()
    assert body["type"] == "/problems/version-conflict"
    assert body["changed_by"] == {"id": agent.id, "name": "Morgan Silva"}
    assert "Morgan Silva" in body["detail"]
    assert body["current"] == claim.json()


async def test_support_agents_can_claim_resolve_reopen_and_close_preserving_assignee(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    first_agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")
    second_agent = await persist_user(database, role=Role.SUPPORT, name="Taylor Kim")
    ticket = await persist_ticket(database, reporter=reporter)

    first_headers = session_headers(first_agent, migrated_settings)
    second_headers = session_headers(second_agent, migrated_settings)

    claimed = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        headers=first_headers,
        json={"to_status": "IN_PROGRESS", "version": 1},
    )
    resolved = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        headers=second_headers,
        json={"to_status": "RESOLVED", "version": 2},
    )
    reopened = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        headers=second_headers,
        json={"to_status": "IN_PROGRESS", "version": 3},
    )
    resolved_again = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        headers=first_headers,
        json={"to_status": "RESOLVED", "version": 4},
    )
    closed = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        headers=second_headers,
        json={"to_status": "CLOSED", "version": 5},
    )
    after_close = await client.post(
        f"/api/v1/tickets/{ticket.id}/transitions",
        headers=first_headers,
        json={"to_status": "IN_PROGRESS", "version": 6},
    )

    assert claimed.status_code == 200
    assert claimed.json()["assignee"] == {"id": first_agent.id, "name": "Morgan Silva"}

    assert resolved.status_code == 200
    assert resolved.json()["assignee"] == {"id": first_agent.id, "name": "Morgan Silva"}

    assert reopened.status_code == 200
    assert reopened.json()["status"] == "IN_PROGRESS"
    assert reopened.json()["assignee"] == {"id": first_agent.id, "name": "Morgan Silva"}

    assert resolved_again.status_code == 200
    assert closed.status_code == 200
    final_body = closed.json()
    assert final_body["status"] == "CLOSED"
    assert final_body["version"] == 6
    assert final_body["assignee"] == {"id": first_agent.id, "name": "Morgan Silva"}
    assert [
        (event["type"], event["from_status"], event["to_status"], event["actor"]["name"])
        for event in final_body["history"]
    ] == [
        ("CREATED", None, "OPEN", "Jordan Lee"),
        ("STATUS_CHANGED", "OPEN", "IN_PROGRESS", "Morgan Silva"),
        ("STATUS_CHANGED", "IN_PROGRESS", "RESOLVED", "Taylor Kim"),
        ("STATUS_CHANGED", "RESOLVED", "IN_PROGRESS", "Taylor Kim"),
        ("STATUS_CHANGED", "IN_PROGRESS", "RESOLVED", "Morgan Silva"),
        ("STATUS_CHANGED", "RESOLVED", "CLOSED", "Taylor Kim"),
    ]

    assert after_close.status_code == 409
    assert after_close.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert after_close.json()["type"] == "/problems/invalid-transition"


async def test_concurrent_double_claim_gives_one_success_and_one_conflict_naming_winner(
    migrated_settings: Settings,
    app: FastAPI,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    agent_a = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")
    agent_b = await persist_user(database, role=Role.SUPPORT, name="Taylor Kim")
    ticket = await persist_ticket(database, reporter=reporter)

    async def claim_as(agent_headers: dict[str, str]) -> tuple[int, str, dict[str, object]]:
        transport = ASGITransport(app=app)
        async with AsyncClient(
            transport=transport,
            base_url="http://testserver",
            headers={**agent_headers, "Origin": migrated_settings.frontend_origin},
        ) as agent_client:
            response = await agent_client.post(
                f"/api/v1/tickets/{ticket.id}/transitions",
                json={"to_status": "IN_PROGRESS", "version": 1},
            )
            return (
                response.status_code,
                response.headers["content-type"],
                response.json(),
            )

    results = await asyncio.gather(
        claim_as(session_headers(agent_a, migrated_settings)),
        claim_as(session_headers(agent_b, migrated_settings)),
    )

    successes = [item for item in results if item[0] == 200]
    conflicts = [item for item in results if item[0] == 409]

    assert len(successes) == 1
    assert len(conflicts) == 1

    winner_body = successes[0][2]
    conflict_content_type = conflicts[0][1]
    conflict_body = conflicts[0][2]

    assert winner_body["status"] == "IN_PROGRESS"
    assert winner_body["version"] == 2
    winner_assignee = winner_body["assignee"]
    assert isinstance(winner_assignee, dict)

    assert conflict_content_type == PROBLEM_MEDIA_TYPE
    assert conflict_body["type"] == "/problems/version-conflict"
    assert conflict_body["changed_by"] == winner_assignee
    assert str(winner_assignee["name"]) in str(conflict_body["detail"])
    assert conflict_body["current"] == winner_body

    async with database.session_factory() as session:
        events = list(
            (
                await session.execute(
                    select(TicketEvent)
                    .where(TicketEvent.ticket_id == ticket.id)
                    .order_by(TicketEvent.id)
                )
            ).scalars()
        )

    assert len(events) == 2
    assert [event.type.value for event in events] == ["CREATED", "STATUS_CHANGED"]


async def test_support_agent_can_reclassify_priority_category_and_both_with_history(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")
    created_at = datetime(2026, 12, 20, 14, 0, 0, tzinfo=UTC)
    ticket = await persist_ticket(
        database,
        reporter=reporter,
        category=Category.IT,
        priority=Priority.LOW,
        created_at=created_at,
    )
    with time_machine.travel(created_at, tick=False):
        headers = session_headers(agent, migrated_settings)

    with time_machine.travel(datetime(2026, 12, 20, 14, 15, 0, tzinfo=UTC), tick=False):
        priority_change = await client.patch(
            f"/api/v1/tickets/{ticket.id}/classification",
            headers=headers,
            json={"priority": "HIGH", "version": 1},
        )

    with time_machine.travel(datetime(2026, 12, 20, 14, 20, 0, tzinfo=UTC), tick=False):
        claim = await client.post(
            f"/api/v1/tickets/{ticket.id}/transitions",
            headers=headers,
            json={"to_status": "IN_PROGRESS", "version": 2},
        )

    with time_machine.travel(datetime(2026, 12, 20, 14, 30, 0, tzinfo=UTC), tick=False):
        category_change = await client.patch(
            f"/api/v1/tickets/{ticket.id}/classification",
            headers=headers,
            json={"category": "FACILITIES", "version": 3},
        )

    with time_machine.travel(datetime(2026, 12, 20, 14, 45, 0, tzinfo=UTC), tick=False):
        both_change = await client.patch(
            f"/api/v1/tickets/{ticket.id}/classification",
            headers=headers,
            json={"category": "HR", "priority": "URGENT", "version": 4},
        )

    assert priority_change.status_code == 200
    priority_body = priority_change.json()
    assert priority_body["category"] == "IT"
    assert priority_body["priority"] == "HIGH"
    assert priority_body["version"] == 2
    assert priority_body["updated_at"] == "2026-12-20T14:15:00Z"
    assert priority_body["history"][0]["category"] is None
    assert priority_body["history"][0]["priority"] is None
    assert priority_body["history"][1]["type"] == "RECLASSIFIED"
    assert priority_body["history"][1]["from_status"] is None
    assert priority_body["history"][1]["to_status"] == "OPEN"
    assert priority_body["history"][1]["category"] == "IT"
    assert priority_body["history"][1]["priority"] == "HIGH"
    assert priority_body["history"][1]["actor"] == {"id": agent.id, "name": "Morgan Silva"}

    assert claim.status_code == 200
    assert category_change.status_code == 200
    category_body = category_change.json()
    assert category_body["category"] == "FACILITIES"
    assert category_body["priority"] == "HIGH"
    assert category_body["version"] == 4
    assert category_body["history"][3]["type"] == "RECLASSIFIED"
    assert category_body["history"][3]["from_status"] is None
    assert category_body["history"][3]["to_status"] == "IN_PROGRESS"
    assert category_body["history"][3]["category"] == "FACILITIES"
    assert category_body["history"][3]["priority"] == "HIGH"

    assert both_change.status_code == 200
    both_body = both_change.json()
    assert both_body["category"] == "HR"
    assert both_body["priority"] == "URGENT"
    assert both_body["version"] == 5
    assert both_body["updated_at"] == "2026-12-20T14:45:00Z"
    assert both_body["history"][4]["type"] == "RECLASSIFIED"
    assert both_body["history"][4]["from_status"] is None
    assert both_body["history"][4]["to_status"] == "IN_PROGRESS"
    assert both_body["history"][4]["category"] == "HR"
    assert both_body["history"][4]["priority"] == "URGENT"
    assert both_body["history"][4]["actor"] == {"id": agent.id, "name": "Morgan Silva"}


async def test_classification_enforces_support_role_validation_closed_state_and_version_conflict(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    first_agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")
    second_agent = await persist_user(database, role=Role.SUPPORT, name="Taylor Kim")
    ticket = await persist_ticket(database, reporter=reporter, priority=Priority.LOW)

    first_headers = session_headers(first_agent, migrated_settings)
    second_headers = session_headers(second_agent, migrated_settings)

    employee_attempt = await client.patch(
        f"/api/v1/tickets/{ticket.id}/classification",
        headers=session_headers(reporter, migrated_settings),
        json={"priority": "HIGH", "version": 1},
    )
    empty_body = await client.patch(
        f"/api/v1/tickets/{ticket.id}/classification",
        headers=first_headers,
        json={"version": 1},
    )
    missing_ticket = await client.patch(
        "/api/v1/tickets/99999/classification",
        headers=first_headers,
        json={"priority": "HIGH", "version": 1},
    )

    first_reclassify = await client.patch(
        f"/api/v1/tickets/{ticket.id}/classification",
        headers=first_headers,
        json={"priority": "HIGH", "version": 1},
    )
    stale_reclassify = await client.patch(
        f"/api/v1/tickets/{ticket.id}/classification",
        headers=second_headers,
        json={"category": "HR", "version": 1},
    )

    closed_ticket = await persist_ticket(
        database,
        reporter=reporter,
        status=TicketStatus.CLOSED,
        assignee=first_agent,
        version=4,
    )
    closed_reclassify = await client.patch(
        f"/api/v1/tickets/{closed_ticket.id}/classification",
        headers=first_headers,
        json={"priority": "URGENT", "version": 4},
    )
    stale_closed_reclassify = await client.patch(
        f"/api/v1/tickets/{closed_ticket.id}/classification",
        headers=first_headers,
        json={"priority": "URGENT", "version": 3},
    )

    assert employee_attempt.status_code == 403
    assert employee_attempt.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert employee_attempt.json()["type"] == "/problems/forbidden"

    assert empty_body.status_code == 422
    assert empty_body.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert empty_body.json()["type"] == "/problems/validation-error"

    assert missing_ticket.status_code == 404
    assert missing_ticket.json()["type"] == "/problems/not-found"

    assert first_reclassify.status_code == 200
    assert stale_reclassify.status_code == 409
    assert stale_reclassify.headers["content-type"] == PROBLEM_MEDIA_TYPE
    stale_body = stale_reclassify.json()
    assert stale_body["type"] == "/problems/version-conflict"
    assert stale_body["changed_by"] == {"id": first_agent.id, "name": "Morgan Silva"}
    assert stale_body["current"]["version"] == 2
    assert stale_body["current"]["priority"] == "HIGH"

    assert closed_reclassify.status_code == 409
    assert closed_reclassify.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert closed_reclassify.json()["type"] == "/problems/ticket-not-editable"
    assert closed_reclassify.json()["detail"] == "Closed tickets can't be reclassified"

    assert stale_closed_reclassify.status_code == 409
    assert stale_closed_reclassify.json()["type"] == "/problems/version-conflict"


@pytest.mark.parametrize(
    ("method", "path", "payload"),
    [
        ("GET", "/api/v1/tickets", None),
        ("GET", "/api/v1/events", None),
        (
            "POST",
            "/api/v1/tickets",
            {
                "title": "VPN drops",
                "description": "Disconnects.",
                "category": "IT",
                "priority": "HIGH",
            },
        ),
        ("GET", "/api/v1/tickets/1", None),
        ("PATCH", "/api/v1/tickets/1", {"title": "New title", "version": 1}),
        ("PATCH", "/api/v1/tickets/1/classification", {"priority": "HIGH", "version": 1}),
        ("POST", "/api/v1/tickets/1/transitions", {"to_status": "IN_PROGRESS", "version": 1}),
    ],
)
async def test_unauthenticated_ticket_requests_return_401_problem_details(
    migrated_settings: Settings,
    client: AsyncClient,
    method: str,
    path: str,
    payload: dict[str, object] | None,
) -> None:
    response = await client.request(method, path, json=payload)

    assert response.status_code == 401
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert response.json()["type"] == "/problems/unauthenticated"
