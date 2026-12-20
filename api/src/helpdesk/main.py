from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.database import get_session, open_database
from helpdesk.core.errors import (
    ProblemDetails,
    ServiceUnavailable,
    register_error_handlers,
)
from helpdesk.core.settings import Settings


class HealthStatus(BaseModel):
    status: Literal["ok"]


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or Settings()
    database = open_database(resolved_settings.database_url)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        yield
        await database.dispose()

    app = FastAPI(title="Helpdesk API", version="0.1.0", lifespan=lifespan)
    app.state.settings = resolved_settings
    app.state.database = database

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[resolved_settings.frontend_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    register_error_handlers(app)
    _register_health_route(app)

    return app


def _register_health_route(app: FastAPI) -> None:
    @app.get(
        "/health",
        operation_id="health",
        response_model=HealthStatus,
        responses={
            503: {
                "model": ProblemDetails,
                "description": "Database is unreachable",
            }
        },
    )
    async def health(
        session: Annotated[AsyncSession, Depends(get_session)],
    ) -> HealthStatus:
        try:
            await session.execute(text("SELECT 1"))
        except (SQLAlchemyError, OSError) as error:
            raise ServiceUnavailable("Database is unreachable") from error

        return HealthStatus(status="ok")
