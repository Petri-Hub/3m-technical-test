import asyncio
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from http.cookies import SimpleCookie
from pathlib import Path
from typing import Any, Final

import pytest
import schemathesis
from fastapi import FastAPI
from hypothesis import settings as hypothesis_settings
from limits import RateLimitItemPerMinute
from pydantic import SecretStr
from schemathesis.checks import positive_data_acceptance
from schemathesis.specs.openapi.schemas import OpenApiSchema

from helpdesk.core.rate_limit import RateLimiter
from helpdesk.core.security import SESSION_COOKIE_NAME, Role
from helpdesk.core.settings import Settings
from helpdesk.main import create_app
from helpdesk.seed import seed_database
from helpdesk.startup import migrate_database

CONTRACT_PATH: Final = Path(__file__).resolve().parents[3] / "contract" / "openapi.json"
EXCLUDED_STREAM_PATH: Final = "/api/v1/events"
FUZZ_FRONTEND_ORIGIN: Final = "http://localhost:5173"
FUZZ_RATE_LIMIT_PER_MINUTE: Final = 100_000
FIXED_SEED_ANCHOR: Final = datetime(2026, 12, 20, 15, 0, 0, tzinfo=UTC)

# Positive-data acceptance flags 422 responses on inputs that satisfy OpenAPI's JSON Schema
# but fail server-side Pydantic semantics (email-validator rejecting .test domains,
# str_strip_whitespace trimming blank strings before min_length, and TicketEdit requiring
# at least one editable field). All other Schemathesis checks remain active.
_EXCLUDED_CHECKS: Final = [positive_data_acceptance]

FuzzCase = schemathesis.Case[Any]


@dataclass(frozen=True)
class FuzzEnvironment:
    app: FastAPI
    origin: str
    support_session_cookie: str
    employee_session_cookie: str


@pytest.fixture(scope="module")
def fuzz_environment(tmp_path_factory: pytest.TempPathFactory) -> FuzzEnvironment:
    database_path = tmp_path_factory.mktemp("fuzz") / "helpdesk.db"
    settings = Settings(
        database_path=database_path,
        frontend_origin=FUZZ_FRONTEND_ORIGIN,
        cookie_secure=False,
        demo_mode=True,
        session_secret=SecretStr("fuzz-session-secret-at-least-32-bytes"),
    )

    migrate_database(settings)
    asyncio.run(seed_database(settings, reference_time=FIXED_SEED_ANCHOR))

    app = create_app(settings)
    app.state.rate_limiter = RateLimiter(RateLimitItemPerMinute(FUZZ_RATE_LIMIT_PER_MINUTE))

    bootstrap_schema = schemathesis.openapi.from_asgi("/openapi.json", app)
    support_cookie = _sign_in_as_demo(bootstrap_schema, settings.frontend_origin, Role.SUPPORT)
    employee_cookie = _sign_in_as_demo(bootstrap_schema, settings.frontend_origin, Role.EMPLOYEE)

    return FuzzEnvironment(
        app=app,
        origin=settings.frontend_origin,
        support_session_cookie=support_cookie,
        employee_session_cookie=employee_cookie,
    )


@pytest.fixture(scope="module")
def support_fuzz_schema(fuzz_environment: FuzzEnvironment) -> OpenApiSchema:
    return _build_authenticated_schema(
        fuzz_environment.app,
        fuzz_environment.support_session_cookie,
    )


@pytest.fixture(scope="module")
def employee_fuzz_schema(fuzz_environment: FuzzEnvironment) -> OpenApiSchema:
    return _build_authenticated_schema(
        fuzz_environment.app,
        fuzz_environment.employee_session_cookie,
    )


support_schema = schemathesis.pytest.from_fixture("support_fuzz_schema").exclude(
    path=EXCLUDED_STREAM_PATH
)
employee_schema = schemathesis.pytest.from_fixture("employee_fuzz_schema").exclude(
    path=EXCLUDED_STREAM_PATH
)


@support_schema.parametrize()
@hypothesis_settings(max_examples=30, deadline=None)
def test_support_agent_requests_conform_to_contract(
    case: FuzzCase,
    fuzz_environment: FuzzEnvironment,
) -> None:
    case.call_and_validate(
        headers={"Origin": fuzz_environment.origin},
        excluded_checks=_EXCLUDED_CHECKS,
    )


@employee_schema.parametrize()
@hypothesis_settings(max_examples=15, deadline=None)
def test_employee_requests_conform_to_contract(
    case: FuzzCase,
    fuzz_environment: FuzzEnvironment,
) -> None:
    case.call_and_validate(
        headers={"Origin": fuzz_environment.origin},
        excluded_checks=_EXCLUDED_CHECKS,
    )


def _build_authenticated_schema(
    app: FastAPI,
    session_cookie: str,
) -> OpenApiSchema:
    loaded = schemathesis.openapi.from_asgi("/openapi.json", app)
    committed = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
    assert loaded.raw_schema == committed

    class _SessionCookieAuth:
        def get(self, case: FuzzCase, context: schemathesis.AuthContext) -> str:
            return session_cookie

        def set(
            self,
            case: FuzzCase,
            data: str,
            context: schemathesis.AuthContext,
        ) -> None:
            if case.cookies is None:
                case.cookies = {}
            case.cookies[SESSION_COOKIE_NAME] = data

    loaded.auth(refresh_interval=None)(_SessionCookieAuth)
    return loaded


def _sign_in_as_demo(
    loaded: OpenApiSchema,
    origin: str,
    role: Role,
) -> str:
    operation = loaded.find_operation_by_id("demoSignIn")
    response = operation.Case(body={"role": role.value}).call(headers={"Origin": origin})

    assert response.status_code == 200
    return _extract_session_cookie(response)


def _extract_session_cookie(response: schemathesis.Response) -> str:
    cookies = SimpleCookie()
    for header_name, values in response.headers.items():
        if header_name.lower() == "set-cookie":
            for raw_value in values:
                cookies.load(raw_value)

    morsel = cookies.get(SESSION_COOKIE_NAME)
    assert morsel is not None

    return morsel.value
