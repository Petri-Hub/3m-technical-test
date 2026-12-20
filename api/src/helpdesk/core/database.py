from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Final, Protocol

from fastapi import Request
from sqlalchemy import event
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import ConnectionPoolEntry

_BEGIN_MODE_OPTION: Final = "sqlite_begin_mode"
_IMMEDIATE_MODE: Final = "IMMEDIATE"

_SQLITE_PRAGMAS: Final = (
    "PRAGMA busy_timeout=5000",
    "PRAGMA journal_mode=WAL",
    "PRAGMA foreign_keys=ON",
    "PRAGMA synchronous=NORMAL",
)


@dataclass(frozen=True)
class Database:
    engine: AsyncEngine
    session_factory: async_sessionmaker[AsyncSession]

    async def dispose(self) -> None:
        await self.engine.dispose()


def open_database(database_url: str) -> Database:
    engine = create_async_engine(database_url)

    event.listen(engine.sync_engine, "connect", _configure_sqlite_connection)
    event.listen(engine.sync_engine, "begin", _begin_sqlite_transaction)

    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    return Database(engine=engine, session_factory=session_factory)


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    database = request.app.state.database
    if not isinstance(database, Database):
        raise RuntimeError("Database has not been initialized on application state")

    async with database.session_factory() as session:
        yield session


@asynccontextmanager
async def write_transaction(session: AsyncSession) -> AsyncIterator[None]:
    async with session.begin():
        await session.connection(execution_options={_BEGIN_MODE_OPTION: _IMMEDIATE_MODE})
        yield


class _SqliteCursor(Protocol):
    def execute(self, statement: str) -> object: ...
    def close(self) -> None: ...


class _SqliteConnection(Protocol):
    isolation_level: str | None

    def cursor(self) -> _SqliteCursor: ...


def _configure_sqlite_connection(
    dbapi_connection: _SqliteConnection,
    _connection_record: ConnectionPoolEntry,
) -> None:
    # Disable the driver's implicit BEGIN so SQLAlchemy controls transaction mode per operation.
    dbapi_connection.isolation_level = None

    cursor = dbapi_connection.cursor()
    try:
        for pragma in _SQLITE_PRAGMAS:
            cursor.execute(pragma)
    finally:
        cursor.close()


def _begin_sqlite_transaction(connection: Connection) -> None:
    mode = connection.get_execution_options().get(_BEGIN_MODE_OPTION)
    statement = "BEGIN IMMEDIATE" if mode == _IMMEDIATE_MODE else "BEGIN"

    connection.exec_driver_sql(statement)
