from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Final, Literal

from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from helpdesk.core.database import Database, DatabaseSession, open_database
from helpdesk.core.errors import (
    ServiceUnavailableError,
    problem_responses,
    register_error_handlers,
)
from helpdesk.core.live_updates import LiveUpdates
from helpdesk.core.rate_limit import RateLimiter
from helpdesk.core.security import require_valid_origin
from helpdesk.core.settings import Settings
from helpdesk.core.telemetry import configure_telemetry
from helpdesk.features.auth.router import router as auth_router
from helpdesk.features.tickets.router import router as tickets_router

API_V1_PREFIX: Final = "/api/v1"


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or Settings()
    database = open_database(resolved_settings.database_url)
    rate_limiter = RateLimiter()
    live_updates = LiveUpdates()
    app = FastAPI(title="Helpdesk API", version="0.1.0", lifespan=_lifespan)

    _keep_in_state(app, resolved_settings, database, rate_limiter, live_updates)
    _allow_requests_from(app, resolved_settings.frontend_origin)
    register_error_handlers(app)
    _include_routers(app)
    configure_telemetry(app, database, resolved_settings)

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
) -> None:
    app.state.settings = settings
    app.state.database = database
    app.state.rate_limiter = rate_limiter
    app.state.live_updates = live_updates


def _allow_requests_from(app: FastAPI, frontend_origin: str) -> None:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[frontend_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )


def _include_routers(app: FastAPI) -> None:
    origin_guard = [Depends(require_valid_origin)]
    app.include_router(health_router)
    app.include_router(auth_router, prefix=API_V1_PREFIX, dependencies=origin_guard)
    app.include_router(tickets_router, prefix=API_V1_PREFIX, dependencies=origin_guard)


class HealthStatus(BaseModel):
    status: Literal["ok"]


health_router = APIRouter(tags=["health"])


@health_router.get(
    "/health",
    operation_id="health",
    response_model=HealthStatus,
    responses=problem_responses(503),
)
async def health(session: DatabaseSession) -> HealthStatus:
    try:
        await session.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError) as error:
        raise ServiceUnavailableError("Database is unreachable") from error

    return HealthStatus(status="ok")
