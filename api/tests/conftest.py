from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr

from helpdesk.core.database import Database
from helpdesk.core.settings import Settings
from helpdesk.main import create_app
from helpdesk.startup import migrate_database


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        database_path=tmp_path / "helpdesk.db",
        frontend_origin="http://localhost:5173",
        cookie_secure=False,
        demo_mode=False,
        session_secret=SecretStr("test-session-secret-at-least-32-bytes"),
    )


@pytest.fixture
def migrated_settings(settings: Settings) -> Settings:
    migrate_database(settings)
    return settings


@pytest.fixture
async def app(migrated_settings: Settings) -> AsyncIterator[FastAPI]:
    application = create_app(migrated_settings)
    yield application

    database = application.state.database
    if isinstance(database, Database):
        await database.dispose()


@pytest.fixture
def database(app: FastAPI) -> Database:
    db = app.state.database
    assert isinstance(db, Database)
    return db


@pytest.fixture
async def client(app: FastAPI, migrated_settings: Settings) -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://testserver",
        headers={"Origin": migrated_settings.frontend_origin},
    ) as http_client:
        yield http_client
