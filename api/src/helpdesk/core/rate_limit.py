from typing import Annotated, Final

from fastapi import Depends, Request
from limits import RateLimitItemPerMinute
from limits.aio.storage import MemoryStorage
from limits.aio.strategies import MovingWindowRateLimiter

from helpdesk.core.errors import RateLimitedError

AUTH_ATTEMPTS_PER_MINUTE: Final = 5
AUTH_RATE_LIMIT: Final = RateLimitItemPerMinute(AUTH_ATTEMPTS_PER_MINUTE)


class RateLimiter:
    def __init__(self, limit: RateLimitItemPerMinute = AUTH_RATE_LIMIT) -> None:
        self._limit = limit
        self._limiter = MovingWindowRateLimiter(MemoryStorage())

    async def enforce(self, namespace: str, *buckets: tuple[str, str]) -> None:
        for bucket, identifier in buckets:
            allowed = await self._limiter.hit(self._limit, namespace, bucket, identifier)
            if not allowed:
                raise RateLimitedError("Too many authentication attempts. Try again in a minute.")


def get_rate_limiter(request: Request) -> RateLimiter:
    rate_limiter = request.app.state.rate_limiter
    if not isinstance(rate_limiter, RateLimiter):
        raise RuntimeError("Rate limiter has not been initialized on application state")

    return rate_limiter


AppRateLimiter = Annotated[RateLimiter, Depends(get_rate_limiter)]


def client_ip(request: Request) -> str:
    if request.client is None:
        return "unknown"

    return request.client.host
