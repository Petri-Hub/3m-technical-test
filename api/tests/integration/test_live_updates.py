import asyncio
import json
from collections.abc import MutableMapping
from datetime import UTC, datetime, timedelta
from typing import Any, Self

import jwt
import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy.exc import IntegrityError

from helpdesk.core.database import Database
from helpdesk.core.live_updates import LiveUpdates
from helpdesk.core.problem_details import PROBLEM_MEDIA_TYPE
from helpdesk.core.security import SESSION_ALGORITHM, SESSION_COOKIE_NAME, Principal, Role
from helpdesk.core.settings import Settings
from helpdesk.features.tickets.models import Category, Priority
from helpdesk.features.tickets.schemas import NewTicket
from helpdesk.features.tickets.service import TicketService
from tests.support.builders import persist_ticket, persist_user, session_headers


class _AsgiEventStream:
    def __init__(
        self,
        app: FastAPI,
        *,
        headers: dict[str, str],
        origin: str,
        pause_on_first_chunk: bool = False,
    ) -> None:
        self._app = app
        self._headers = headers
        self._origin = origin
        self._pause_on_first_chunk = pause_on_first_chunk
        self._allow_send = asyncio.Event()
        if not pause_on_first_chunk:
            self._allow_send.set()
        self._first_chunk_paused = asyncio.Event()
        self._started = asyncio.Event()
        self._closed = asyncio.Event()
        self._disconnect = asyncio.Event()
        self._chunks: asyncio.Queue[str | None] = asyncio.Queue()
        self._task: asyncio.Task[None] | None = None
        self.status_code: int | None = None
        self.response_headers: dict[str, str] = {}

    async def __aenter__(self) -> Self:
        self._task = asyncio.create_task(self._run())
        await asyncio.wait_for(self._started.wait(), timeout=2.0)
        await asyncio.sleep(0)
        return self

    async def __aexit__(self, *_exc: object) -> None:
        await self.close()

    async def next_frame(self) -> str | None:
        return await asyncio.wait_for(self._chunks.get(), timeout=2.0)

    async def wait_until_paused(self) -> None:
        await asyncio.wait_for(self._first_chunk_paused.wait(), timeout=2.0)

    def resume_reading(self) -> None:
        self._allow_send.set()

    async def wait_until_closed(self) -> None:
        await asyncio.wait_for(self._closed.wait(), timeout=2.0)

    async def close(self) -> None:
        self._allow_send.set()
        self._disconnect.set()
        if self._task is not None:
            await asyncio.wait_for(self._task, timeout=2.0)

    async def _run(self) -> None:
        raw_headers = [
            (key.lower().encode("latin-1"), value.encode("latin-1"))
            for key, value in {
                "origin": self._origin,
                "accept": "text/event-stream",
                **self._headers,
            }.items()
        ]
        scope: dict[str, Any] = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1",
            "method": "GET",
            "scheme": "http",
            "path": "/api/v1/events",
            "raw_path": b"/api/v1/events",
            "query_string": b"",
            "headers": raw_headers,
            "client": ("127.0.0.1", 12345),
            "server": ("testserver", 80),
        }
        request_sent = False

        async def receive() -> dict[str, Any]:
            nonlocal request_sent
            if not request_sent:
                request_sent = True
                return {"type": "http.request", "body": b"", "more_body": False}

            await self._disconnect.wait()
            return {"type": "http.disconnect"}

        async def send(message: MutableMapping[str, Any]) -> None:
            if message["type"] == "http.response.start":
                self.status_code = int(message["status"])
                self.response_headers = {
                    key.decode("latin-1").lower(): value.decode("latin-1")
                    for key, value in message.get("headers", [])
                }
                self._started.set()
                return

            if message["type"] == "http.response.body":
                body = bytes(message.get("body", b""))
                more_body = bool(message.get("more_body", False))

                if body:
                    if not self._allow_send.is_set():
                        self._first_chunk_paused.set()
                        await self._allow_send.wait()

                    await self._chunks.put(body.decode("utf-8"))

                if not more_body:
                    self._closed.set()
                    await self._chunks.put(None)

        await self._app(scope, receive, send)


def _database_from(app: FastAPI) -> Database:
    database = app.state.database
    assert isinstance(database, Database)
    return database


def _parse_sse_event(frame: str | None) -> tuple[str, dict[str, object]]:
    assert frame is not None
    lines = [line for line in frame.strip().splitlines() if line]
    event_line = next(line for line in lines if line.startswith("event: "))
    data_line = next(line for line in lines if line.startswith("data: "))

    return (
        event_line.removeprefix("event: "),
        json.loads(data_line.removeprefix("data: ")),
    )


async def test_unauthenticated_and_expired_event_stream_requests_return_401(
    migrated_settings: Settings,
    client: AsyncClient,
) -> None:
    expired_token = jwt.encode(
        {
            "sub": "1",
            "role": Role.EMPLOYEE.value,
            "iat": datetime.now(UTC) - timedelta(hours=9),
            "exp": datetime.now(UTC) - timedelta(seconds=5),
        },
        migrated_settings.session_secret.get_secret_value(),
        algorithm=SESSION_ALGORITHM,
    )

    missing_cookie = await client.get("/api/v1/events")
    expired_cookie = await client.get(
        "/api/v1/events",
        headers={"Cookie": f"{SESSION_COOKIE_NAME}={expired_token}"},
    )

    assert missing_cookie.status_code == 401
    assert missing_cookie.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert missing_cookie.json()["type"] == "/problems/unauthenticated"

    assert expired_cookie.status_code == 401
    assert expired_cookie.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert expired_cookie.json()["type"] == "/problems/unauthenticated"


async def test_employee_event_stream_receives_own_ticket_changes_and_not_others(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    alice = await persist_user(database, role=Role.EMPLOYEE, name="Alice Chen")
    bob = await persist_user(database, role=Role.EMPLOYEE, name="Bob Martins")
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")

    alice_headers = session_headers(alice, migrated_settings)
    bob_headers = session_headers(bob, migrated_settings)
    agent_headers = session_headers(agent, migrated_settings)

    async with (
        _AsgiEventStream(
            app,
            headers=alice_headers,
            origin=migrated_settings.frontend_origin,
        ) as alice_stream,
        _AsgiEventStream(
            app,
            headers=bob_headers,
            origin=migrated_settings.frontend_origin,
        ) as bob_stream,
    ):
        assert alice_stream.status_code == 200
        assert alice_stream.response_headers["content-type"].startswith("text/event-stream")
        assert alice_stream.response_headers["cache-control"] == "no-cache"
        assert alice_stream.response_headers["x-accel-buffering"] == "no"

        alice_created = await client.post(
            "/api/v1/tickets",
            headers=alice_headers,
            json={
                "title": "VPN drops on floor 4",
                "description": "Disconnects every ten minutes.",
                "category": "IT",
                "priority": "HIGH",
            },
        )
        alice_ticket_id = alice_created.json()["id"]

        bob_created = await client.post(
            "/api/v1/tickets",
            headers=bob_headers,
            json={
                "title": "Coffee machine leaking",
                "description": "Puddle near the counter.",
                "category": "FACILITIES",
                "priority": "LOW",
            },
        )
        bob_ticket_id = bob_created.json()["id"]

        await client.patch(
            f"/api/v1/tickets/{alice_ticket_id}",
            headers=alice_headers,
            json={"priority": "URGENT", "version": 1},
        )
        await client.post(
            f"/api/v1/tickets/{alice_ticket_id}/transitions",
            headers=agent_headers,
            json={"to_status": "IN_PROGRESS", "version": 2},
        )

        alice_events = [
            _parse_sse_event(await alice_stream.next_frame()),
            _parse_sse_event(await alice_stream.next_frame()),
            _parse_sse_event(await alice_stream.next_frame()),
        ]
        bob_first = _parse_sse_event(await bob_stream.next_frame())

        with pytest.raises(TimeoutError):
            async with asyncio.timeout(0.05):
                await bob_stream.next_frame()

    assert alice_events == [
        ("ticket.created", {"ticket_id": alice_ticket_id, "version": 1}),
        ("ticket.updated", {"ticket_id": alice_ticket_id, "version": 2}),
        ("ticket.updated", {"ticket_id": alice_ticket_id, "version": 3}),
    ]
    assert bob_first == ("ticket.created", {"ticket_id": bob_ticket_id, "version": 1})


async def test_support_event_stream_receives_all_ticket_changes(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    alice = await persist_user(database, role=Role.EMPLOYEE, name="Alice Chen")
    bob = await persist_user(database, role=Role.EMPLOYEE, name="Bob Martins")
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")

    alice_headers = session_headers(alice, migrated_settings)
    bob_headers = session_headers(bob, migrated_settings)
    agent_headers = session_headers(agent, migrated_settings)

    async with _AsgiEventStream(
        app,
        headers=agent_headers,
        origin=migrated_settings.frontend_origin,
    ) as support_stream:
        first_ticket = (
            await client.post(
                "/api/v1/tickets",
                headers=alice_headers,
                json={
                    "title": "Monitor flickers",
                    "description": "Screen blinks every minute.",
                    "category": "IT",
                    "priority": "MEDIUM",
                },
            )
        ).json()
        second_ticket = (
            await client.post(
                "/api/v1/tickets",
                headers=bob_headers,
                json={
                    "title": "Need new access badge",
                    "description": "Current badge stopped scanning.",
                    "category": "HR",
                    "priority": "HIGH",
                },
            )
        ).json()
        await client.post(
            f"/api/v1/tickets/{second_ticket['id']}/transitions",
            headers=agent_headers,
            json={"to_status": "IN_PROGRESS", "version": 1},
        )
        await client.patch(
            f"/api/v1/tickets/{second_ticket['id']}/classification",
            headers=agent_headers,
            json={"priority": "URGENT", "version": 2},
        )

        received = [
            _parse_sse_event(await support_stream.next_frame()),
            _parse_sse_event(await support_stream.next_frame()),
            _parse_sse_event(await support_stream.next_frame()),
            _parse_sse_event(await support_stream.next_frame()),
        ]

    assert received == [
        ("ticket.created", {"ticket_id": first_ticket["id"], "version": 1}),
        ("ticket.created", {"ticket_id": second_ticket["id"], "version": 1}),
        ("ticket.updated", {"ticket_id": second_ticket["id"], "version": 2}),
        ("ticket.updated", {"ticket_id": second_ticket["id"], "version": 3}),
    ]


async def test_event_stream_sends_keep_alive_comment_when_idle(
    migrated_settings: Settings,
    app: FastAPI,
) -> None:
    app.state.live_updates = LiveUpdates(keep_alive_seconds=0.05)
    database = _database_from(app)
    employee = await persist_user(database, role=Role.EMPLOYEE)

    async with _AsgiEventStream(
        app,
        headers=session_headers(employee, migrated_settings),
        origin=migrated_settings.frontend_origin,
    ) as stream:
        frame = await stream.next_frame()

    assert frame == ": keep-alive\n\n"


async def test_event_stream_closes_when_queue_fills(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    app.state.live_updates = LiveUpdates(queue_size=2)
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE)
    agent = await persist_user(database, role=Role.SUPPORT)
    reporter_headers = session_headers(reporter, migrated_settings)
    agent_headers = session_headers(agent, migrated_settings)

    async with _AsgiEventStream(
        app,
        headers=agent_headers,
        origin=migrated_settings.frontend_origin,
        pause_on_first_chunk=True,
    ) as slow_stream:
        created = (
            await client.post(
                "/api/v1/tickets",
                headers=reporter_headers,
                json={
                    "title": "Slow client queue test",
                    "description": "Triggers first chunk.",
                    "category": "IT",
                    "priority": "MEDIUM",
                },
            )
        ).json()
        await slow_stream.wait_until_paused()

        ticket_id = created["id"]
        await client.patch(
            f"/api/v1/tickets/{ticket_id}",
            headers=reporter_headers,
            json={"priority": "HIGH", "version": 1},
        )
        await client.patch(
            f"/api/v1/tickets/{ticket_id}",
            headers=reporter_headers,
            json={"priority": "URGENT", "version": 2},
        )
        await client.post(
            f"/api/v1/tickets/{ticket_id}/transitions",
            headers=agent_headers,
            json={"to_status": "IN_PROGRESS", "version": 3},
        )

        slow_stream.resume_reading()
        first_frame = await slow_stream.next_frame()
        closing_frame = await slow_stream.next_frame()
        await slow_stream.wait_until_closed()

    assert _parse_sse_event(first_frame) == (
        "ticket.created",
        {"ticket_id": ticket_id, "version": 1},
    )
    assert closing_frame is None


async def test_event_stream_closes_when_session_token_expires(
    migrated_settings: Settings,
    app: FastAPI,
) -> None:
    now = datetime.now(UTC)
    short_lived_token = jwt.encode(
        {
            "sub": "1",
            "role": Role.EMPLOYEE.value,
            "iat": now,
            "exp": now + timedelta(seconds=1),
        },
        migrated_settings.session_secret.get_secret_value(),
        algorithm=SESSION_ALGORITHM,
    )

    async with _AsgiEventStream(
        app,
        headers={"Cookie": f"{SESSION_COOKIE_NAME}={short_lived_token}"},
        origin=migrated_settings.frontend_origin,
    ) as stream:
        assert stream.status_code == 200
        assert stream.response_headers["content-type"].startswith("text/event-stream")
        await stream.wait_until_closed()
        assert await stream.next_frame() is None


async def test_nothing_is_published_when_ticket_transaction_fails(
    migrated_settings: Settings,
    app: FastAPI,
    client: AsyncClient,
) -> None:
    database = _database_from(app)
    reporter = await persist_user(database, role=Role.EMPLOYEE, name="Jordan Lee")
    other = await persist_user(database, role=Role.EMPLOYEE, name="Casey Patel")
    agent = await persist_user(database, role=Role.SUPPORT, name="Morgan Silva")
    ticket = await persist_ticket(database, reporter=reporter)

    live_updates = app.state.live_updates
    assert isinstance(live_updates, LiveUpdates)
    support_principal = Principal(user_id=agent.id, role=Role.SUPPORT)

    async with live_updates.stream_for(support_principal) as queue:
        forbidden_edit = await client.patch(
            f"/api/v1/tickets/{ticket.id}",
            headers=session_headers(other, migrated_settings),
            json={"title": "Blocked edit", "version": 1},
        )
        stale_edit = await client.patch(
            f"/api/v1/tickets/{ticket.id}",
            headers=session_headers(reporter, migrated_settings),
            json={"title": "Stale version edit", "version": 99},
        )
        invalid_transition = await client.post(
            f"/api/v1/tickets/{ticket.id}/transitions",
            headers=session_headers(agent, migrated_settings),
            json={"to_status": "CLOSED", "version": 1},
        )
        stale_transition = await client.post(
            f"/api/v1/tickets/{ticket.id}/transitions",
            headers=session_headers(agent, migrated_settings),
            json={"to_status": "IN_PROGRESS", "version": 99},
        )

        payload = NewTicket(
            title="Missing reporter",
            description="Fails foreign key constraint.",
            category=Category.IT,
            priority=Priority.LOW,
        )
        missing_reporter = Principal(user_id=999999, role=Role.EMPLOYEE)
        async with database.session_factory() as session:
            service = TicketService(session, live_updates)
            with pytest.raises(IntegrityError):
                await service.create(payload, missing_reporter)

        assert forbidden_edit.status_code == 403
        assert stale_edit.status_code == 409
        assert invalid_transition.status_code == 409
        assert stale_transition.status_code == 409
        assert queue.empty()
