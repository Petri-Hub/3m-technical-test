from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any, Final

from fastapi import Depends, FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from starlette.exceptions import HTTPException as StarletteHTTPException

from helpdesk.core.database import Database, open_database
from helpdesk.core.dependencies import require_valid_origin
from helpdesk.core.errors import DomainError
from helpdesk.core.live_updates import LiveUpdates
from helpdesk.core.problem_details import (
    problem_details_openapi,
    respond_to_domain_error,
    respond_to_http_error,
    respond_to_validation_error,
)
from helpdesk.core.rate_limit import RateLimiter
from helpdesk.core.settings import Settings
from helpdesk.core.telemetry import Telemetry, start_telemetry, trace_database_queries
from helpdesk.features.auth.router import router as auth_router
from helpdesk.features.health.router import router as health_router
from helpdesk.features.tickets.router import router as tickets_router

API_V1_PREFIX: Final = "/api/v1"


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or Settings()
    database = open_database(resolved_settings.database_url)
    rate_limiter = RateLimiter()
    live_updates = LiveUpdates()

    app = FastAPI(title="Helpdesk API", version="0.1.0", lifespan=_lifespan)
    telemetry = start_telemetry(resolved_settings, service_version=app.version)

    _keep_in_state(app, resolved_settings, database, rate_limiter, live_updates, telemetry)
    _allow_requests_from(app, resolved_settings.frontend_origin)
    _answer_errors_with_problem_details(app)
    _document_errors_as_problem_details(app)
    _include_routers(app)
    _trace_requests(app, telemetry)
    trace_database_queries(database, telemetry)

    return app


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    yield
    app.state.live_updates.close_all()
    await app.state.database.dispose()


def _keep_in_state(
    app: FastAPI,
    settings: Settings,
    database: Database,
    rate_limiter: RateLimiter,
    live_updates: LiveUpdates,
    telemetry: Telemetry,
) -> None:
    app.state.settings = settings
    app.state.database = database
    app.state.rate_limiter = rate_limiter
    app.state.live_updates = live_updates
    app.state.telemetry = telemetry


def _allow_requests_from(app: FastAPI, frontend_origin: str) -> None:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[frontend_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )


def _answer_errors_with_problem_details(app: FastAPI) -> None:
    app.exception_handler(DomainError)(respond_to_domain_error)
    app.exception_handler(RequestValidationError)(respond_to_validation_error)
    app.exception_handler(StarletteHTTPException)(respond_to_http_error)


def _document_errors_as_problem_details(app: FastAPI) -> None:
    def openapi() -> dict[str, Any]:
        if app.openapi_schema is None:
            app.openapi_schema = problem_details_openapi(app)

        return app.openapi_schema

    app.openapi = openapi  # type: ignore[method-assign]  # FastAPI documents replacing app.openapi for schema customization.


def _include_routers(app: FastAPI) -> None:
    origin_guard = [Depends(require_valid_origin)]
    app.include_router(health_router)
    app.include_router(auth_router, prefix=API_V1_PREFIX, dependencies=origin_guard)
    app.include_router(tickets_router, prefix=API_V1_PREFIX, dependencies=origin_guard)


def _trace_requests(app: FastAPI, telemetry: Telemetry) -> None:
    FastAPIInstrumentor.instrument_app(
        app,
        tracer_provider=telemetry.tracer_provider,
        exclude_spans=["receive", "send"],
    )
