from datetime import UTC, datetime, timedelta

import pytest
import time_machine
from starlette.requests import Request

from helpdesk.core.dependencies import require_valid_origin
from helpdesk.core.errors import ForbiddenError, RateLimitedError
from helpdesk.core.rate_limit import RateLimiter, client_ip
from helpdesk.core.settings import Settings
from helpdesk.features.auth.passwords import (
    ARGON2_MEMORY_COST_KIB,
    ARGON2_PARALLELISM,
    ARGON2_TIME_COST,
    hash_password,
    verify_password,
)


def test_hash_password_uses_owasp_argon2id_parameters_and_unique_salts() -> None:
    plaintext = "correct-horse-battery-staple"

    first_hash = hash_password(plaintext)
    second_hash = hash_password(plaintext)

    expected_prefix = (
        f"$argon2id$v=19$m={ARGON2_MEMORY_COST_KIB},t={ARGON2_TIME_COST},p={ARGON2_PARALLELISM}$"
    )
    assert first_hash.startswith(expected_prefix)
    assert plaintext not in first_hash
    assert first_hash != second_hash
    assert verify_password(plaintext, first_hash) is True
    assert verify_password("wrong-horse-battery-staple", first_hash) is False


def test_verify_password_returns_false_for_unrecognized_hash_format() -> None:
    assert verify_password("correct-horse-battery-staple", "not-an-argon2-hash") is False


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_require_valid_origin_rejects_missing_and_wrong_origin_on_mutations(
    method: str,
    settings: Settings,
) -> None:
    missing_request = _make_request(method, origin=None)
    wrong_request = _make_request(method, origin="https://evil.example")
    matching_request = _make_request(method, origin=settings.frontend_origin)

    with pytest.raises(ForbiddenError):
        require_valid_origin(missing_request, settings)

    with pytest.raises(ForbiddenError):
        require_valid_origin(wrong_request, settings)

    require_valid_origin(matching_request, settings)


@pytest.mark.parametrize("method", ["GET", "HEAD", "OPTIONS"])
def test_require_valid_origin_allows_safe_methods_without_origin(
    method: str,
    settings: Settings,
) -> None:
    request = _make_request(method, origin=None)

    require_valid_origin(request, settings)


async def test_rate_limiter_trips_after_five_attempts_and_resets_after_one_minute() -> None:
    limiter = RateLimiter()
    start = datetime(2026, 12, 20, 12, 0, 0, tzinfo=UTC)

    with time_machine.travel(start, tick=False):
        for _ in range(5):
            await limiter.enforce("auth:login", ("ip", "203.0.113.5"), ("email", "a@example.com"))

        with pytest.raises(RateLimitedError):
            await limiter.enforce("auth:login", ("ip", "203.0.113.5"), ("email", "a@example.com"))

    with time_machine.travel(start + timedelta(seconds=61), tick=False):
        await limiter.enforce("auth:login", ("ip", "203.0.113.5"), ("email", "a@example.com"))


def test_client_ip_falls_back_to_unknown_when_client_is_absent() -> None:
    request_without_client = _make_request("POST", origin=None, client=None)
    request_with_client = _make_request("POST", origin=None, client=("198.51.100.7", 4321))

    assert client_ip(request_without_client) == "unknown"
    assert client_ip(request_with_client) == "198.51.100.7"


def _make_request(
    method: str,
    *,
    origin: str | None,
    client: tuple[str, int] | None = ("127.0.0.1", 1234),
) -> Request:
    headers = [] if origin is None else [(b"origin", origin.encode("latin-1"))]
    scope = {
        "type": "http",
        "method": method,
        "path": "/api/v1/auth/login",
        "headers": headers,
        "client": client,
    }
    return Request(scope)
