import asyncio
import json
from collections import defaultdict
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated, Final, Literal, Self

import jwt
from fastapi import Depends, Request
from fastapi.sse import EventSourceResponse, format_sse_event

from helpdesk.core.security import SESSION_ALGORITHM, SESSION_COOKIE_NAME, Principal, Role
from helpdesk.core.settings import Settings

DEFAULT_QUEUE_SIZE: Final = 100
DEFAULT_KEEP_ALIVE_SECONDS: Final = 15.0
KEEP_ALIVE_COMMENT: Final = "keep-alive"
SSE_RESPONSE_HEADERS: Final[dict[str, str]] = {
    "Cache-Control": "no-cache",
    "X-Accel-Buffering": "no",
}

type TicketChangeKind = Literal["ticket.created", "ticket.updated"]
type StreamQueue = asyncio.Queue[TicketChanged | None]


@dataclass(frozen=True)
class TicketChanged:
    kind: TicketChangeKind
    ticket_id: int
    version: int
    reporter_id: int

    @classmethod
    def created(cls, ticket_id: int, version: int, reporter_id: int) -> Self:
        return cls("ticket.created", ticket_id, version, reporter_id)

    @classmethod
    def updated(cls, ticket_id: int, version: int, reporter_id: int) -> Self:
        return cls("ticket.updated", ticket_id, version, reporter_id)

    def visible_to(self, principal: Principal) -> bool:
        return principal.role is Role.SUPPORT or principal.user_id == self.reporter_id

    def payload(self) -> dict[str, int]:
        return {"ticket_id": self.ticket_id, "version": self.version}


class LiveUpdates:
    def __init__(
        self,
        *,
        queue_size: int = DEFAULT_QUEUE_SIZE,
        keep_alive_seconds: float = DEFAULT_KEEP_ALIVE_SECONDS,
    ) -> None:
        if queue_size < 1:
            raise ValueError("Live updates queue_size must be at least 1")

        if keep_alive_seconds <= 0:
            raise ValueError("Live updates keep_alive_seconds must be positive")

        self._queue_size = queue_size
        self._keep_alive_seconds = keep_alive_seconds
        self._streams: dict[Principal, set[StreamQueue]] = defaultdict(set)

    @property
    def keep_alive_seconds(self) -> float:
        return self._keep_alive_seconds

    @property
    def active_stream_count(self) -> int:
        return sum(len(queues) for queues in self._streams.values())

    def publish(self, change: TicketChanged) -> None:
        overflowed: list[tuple[Principal, StreamQueue]] = []

        for principal, queues in list(self._streams.items()):
            if not change.visible_to(principal):
                continue

            for queue in list(queues):
                if not _offer(queue, change):
                    overflowed.append((principal, queue))

        for principal, queue in overflowed:
            self._close_stream(principal, queue)

    @asynccontextmanager
    async def stream_for(self, principal: Principal) -> AsyncIterator[StreamQueue]:
        queue: StreamQueue = asyncio.Queue(maxsize=self._queue_size)
        self._streams[principal].add(queue)

        try:
            yield queue
        finally:
            self._detach(principal, queue)

    def response_for(
        self,
        principal: Principal,
        *,
        expires_at: datetime | None = None,
    ) -> EventSourceResponse:
        return EventSourceResponse(
            self._encode_events(principal, expires_at=expires_at),
            headers=SSE_RESPONSE_HEADERS,
        )

    def close_all(self) -> None:
        for principal, queues in list(self._streams.items()):
            for queue in list(queues):
                self._close_stream(principal, queue)

    async def _encode_events(
        self,
        principal: Principal,
        *,
        expires_at: datetime | None = None,
    ) -> AsyncIterator[bytes]:
        async with self.stream_for(principal) as queue:
            while True:
                wait_seconds = _next_wait_seconds(expires_at, self._keep_alive_seconds)
                if wait_seconds <= 0:
                    return

                try:
                    change = await asyncio.wait_for(queue.get(), timeout=wait_seconds)
                except TimeoutError:
                    if _is_expired(expires_at):
                        return

                    yield format_sse_event(comment=KEEP_ALIVE_COMMENT)
                    continue

                if change is None or _is_expired(expires_at):
                    return

                yield format_sse_event(
                    event=change.kind,
                    data_str=json.dumps(change.payload()),
                )

    def _close_stream(self, principal: Principal, queue: StreamQueue) -> None:
        self._detach(principal, queue)
        _drain_and_signal_close(queue)

    def _detach(self, principal: Principal, queue: StreamQueue) -> None:
        queues = self._streams.get(principal)
        if queues is None:
            return

        queues.discard(queue)
        if not queues:
            self._streams.pop(principal, None)


def get_live_updates(request: Request) -> LiveUpdates:
    live_updates = request.app.state.live_updates
    if not isinstance(live_updates, LiveUpdates):
        raise RuntimeError("Live updates broker has not been initialized on application state")

    return live_updates


AppLiveUpdates = Annotated[LiveUpdates, Depends(get_live_updates)]


def session_expires_at(request: Request, settings: Settings) -> datetime | None:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if token is None:
        return None

    try:
        payload = jwt.decode(
            token,
            settings.session_secret.get_secret_value(),
            algorithms=[SESSION_ALGORITHM],
            options={"require": ["exp"]},
        )
    except jwt.PyJWTError:
        return datetime.min.replace(tzinfo=UTC)

    exp = payload.get("exp")
    if not isinstance(exp, (int, float)):
        return datetime.min.replace(tzinfo=UTC)

    return datetime.fromtimestamp(exp, tz=UTC)


def _offer(queue: StreamQueue, change: TicketChanged) -> bool:
    try:
        queue.put_nowait(change)
    except asyncio.QueueFull:
        return False

    return True


def _drain_and_signal_close(queue: StreamQueue) -> None:
    while not queue.empty():
        queue.get_nowait()

    queue.put_nowait(None)


def _next_wait_seconds(expires_at: datetime | None, keep_alive_seconds: float) -> float:
    if expires_at is None:
        return keep_alive_seconds

    remaining = (expires_at - datetime.now(UTC)).total_seconds()
    return min(keep_alive_seconds, remaining)


def _is_expired(expires_at: datetime | None) -> bool:
    return expires_at is not None and datetime.now(UTC) >= expires_at
