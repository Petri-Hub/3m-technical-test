from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.database import Database, get_session, open_database
from helpdesk.core.errors import (
    ProblemDetails,
    ServiceUnavailableError,
    register_error_handlers,
)
from helpdesk.core.settings import Settings


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or Settings()
    database = open_database(resolved_settings.database_url)
    app = FastAPI(title="Helpdesk API", version="0.1.0", lifespan=_lifespan)

    _keep_in_state(app, resolved_settings, database)
    _allow_requests_from(app, resolved_settings.frontend_origin)
    register_error_handlers(app)
    _include_routers(app)

    return app


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    yield
    await app.state.database.dispose()


def _keep_in_state(app: FastAPI, settings: Settings, database: Database) -> None:
    app.state.settings = settings
    app.state.database = database


def _allow_requests_from(app: FastAPI, frontend_origin: str) -> None:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[frontend_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )


def _include_routers(app: FastAPI) -> None:
    app.include_router(health_router)


class HealthStatus(BaseModel):
    status: Literal["ok"]


health_router = APIRouter()


@health_router.get(
    "/health",
    operation_id="health",
    response_model=HealthStatus,
    responses={503: {"model": ProblemDetails, "description": "Database is unreachable"}},
)
async def health(session: Annotated[AsyncSession, Depends(get_session)]) -> HealthStatus:
    try:
        await session.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError) as error:
        raise ServiceUnavailableError("Database is unreachable") from error

    return HealthStatus(status="ok")
