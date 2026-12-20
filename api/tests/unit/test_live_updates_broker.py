import asyncio
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from starlette.requests import Request

from helpdesk.core.live_updates import LiveUpdates, TicketChanged
from helpdesk.core.security import (
    SESSION_ALGORITHM,
    SESSION_COOKIE_NAME,
    Principal,
    Role,
    session_expires_at,
)
from helpdesk.core.settings import Settings


async def test_employee_stream_receives_own_ticket_changes_and_not_others() -> None:
    broker = LiveUpdates()
    alice = Principal(user_id=1, role=Role.EMPLOYEE)
    bob = Principal(user_id=2, role=Role.EMPLOYEE)

    async with broker.stream_for(alice) as alice_queue, broker.stream_for(bob) as bob_queue:
        alice_created = TicketChanged.created(ticket_id=10, version=1, reporter_id=alice.user_id)
        bob_created = TicketChanged.created(ticket_id=11, version=1, reporter_id=bob.user_id)
        alice_updated = TicketChanged.updated(ticket_id=10, version=2, reporter_id=alice.user_id)

        broker.publish(alice_created)
        broker.publish(bob_created)
        broker.publish(alice_updated)

        assert await alice_queue.get() == alice_created
        assert await alice_queue.get() == alice_updated
        assert alice_queue.empty()

        assert await bob_queue.get() == bob_created
        assert bob_queue.empty()


async def test_support_stream_receives_all_ticket_changes() -> None:
    broker = LiveUpdates()
    support = Principal(user_id=9, role=Role.SUPPORT)

    async with broker.stream_for(support) as queue:
        first = TicketChanged.created(ticket_id=1, version=1, reporter_id=100)
        second = TicketChanged.created(ticket_id=2, version=1, reporter_id=200)
        third = TicketChanged.updated(ticket_id=1, version=2, reporter_id=100)

        broker.publish(first)
        broker.publish(second)
        broker.publish(third)

        assert await queue.get() == first
        assert await queue.get() == second
        assert await queue.get() == third
        assert queue.empty()


async def test_full_queue_closes_only_the_overflowed_stream() -> None:
    broker = LiveUpdates(queue_size=2)
    support = Principal(user_id=9, role=Role.SUPPORT)

    async with broker.stream_for(support) as slow_queue, broker.stream_for(support) as fast_queue:
        first = TicketChanged.created(ticket_id=1, version=1, reporter_id=5)
        second = TicketChanged.updated(ticket_id=1, version=2, reporter_id=5)
        third = TicketChanged.updated(ticket_id=1, version=3, reporter_id=5)

        broker.publish(first)
        assert await fast_queue.get() == first

        broker.publish(second)
        assert await fast_queue.get() == second

        broker.publish(third)

        assert await slow_queue.get() is None
        assert slow_queue.empty()
        assert await fast_queue.get() == third
        assert broker.active_stream_count == 1

    assert broker.active_stream_count == 0


async def test_closing_all_streams_signals_close_and_empties_broker() -> None:
    broker = LiveUpdates()
    employee = Principal(user_id=3, role=Role.EMPLOYEE)
    support = Principal(user_id=4, role=Role.SUPPORT)

    async with broker.stream_for(employee) as employee_queue, broker.stream_for(support) as queue:
        assert broker.active_stream_count == 2

        broker.close_all()

        assert broker.active_stream_count == 0
        assert await employee_queue.get() is None
        assert await queue.get() is None


def test_live_updates_rejects_invalid_bounds() -> None:
    with pytest.raises(ValueError, match="queue_size"):
        LiveUpdates(queue_size=0)

    with pytest.raises(ValueError, match="keep_alive_seconds"):
        LiveUpdates(keep_alive_seconds=0)


def test_ticket_changed_payload_contains_ids_only() -> None:
    change = TicketChanged.updated(ticket_id=42, version=3, reporter_id=7)

    assert change.payload() == {"ticket_id": 42, "version": 3}


def test_session_expires_at_handles_missing_and_invalid_cookies(settings: Settings) -> None:
    no_cookie_request = _request_with_cookie(None)
    bad_cookie_request = _request_with_cookie("not-a-jwt")
    non_numeric_exp = jwt.encode(
        {"sub": "1", "role": Role.EMPLOYEE.value, "exp": "invalid"},
        settings.session_secret.get_secret_value(),
        algorithm=SESSION_ALGORITHM,
    )
    valid_exp = datetime.now(UTC) + timedelta(minutes=5)
    valid_token = jwt.encode(
        {
            "sub": "1",
            "role": Role.EMPLOYEE.value,
            "iat": datetime.now(UTC),
            "exp": valid_exp,
        },
        settings.session_secret.get_secret_value(),
        algorithm=SESSION_ALGORITHM,
    )

    assert session_expires_at(no_cookie_request, settings) is None
    assert session_expires_at(bad_cookie_request, settings) == datetime.min.replace(tzinfo=UTC)
    assert session_expires_at(_request_with_cookie(non_numeric_exp), settings) == (
        datetime.min.replace(tzinfo=UTC)
    )

    parsed_exp = session_expires_at(_request_with_cookie(valid_token), settings)
    assert parsed_exp is not None
    assert abs((parsed_exp - valid_exp).total_seconds()) < 1


async def test_live_updates_stream_cleans_up_when_cancelled() -> None:
    broker = LiveUpdates()
    employee = Principal(user_id=1, role=Role.EMPLOYEE)
    entered = asyncio.Event()

    async def subscriber() -> None:
        async with broker.stream_for(employee) as queue:
            entered.set()
            await queue.get()

    task = asyncio.create_task(subscriber())
    await entered.wait()
    assert broker.active_stream_count == 1

    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task

    assert broker.active_stream_count == 0


def _request_with_cookie(cookie_value: str | None) -> Request:
    headers: list[tuple[bytes, bytes]] = []
    if cookie_value is not None:
        headers.append((b"cookie", f"{SESSION_COOKIE_NAME}={cookie_value}".encode()))

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/api/v1/events",
        "raw_path": b"/api/v1/events",
        "query_string": b"",
        "headers": headers,
        "client": ("127.0.0.1", 12345),
        "server": ("testserver", 80),
    }

    return Request(scope)
