import asyncio

from alembic import context
from sqlalchemy import MetaData, pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine

from helpdesk.core.database import Base
from helpdesk.core.settings import Settings
from helpdesk.features.auth import models as auth_models  # noqa: F401  # Registers User on Base.metadata.
from helpdesk.features.tickets import models as ticket_models  # noqa: F401  # Registers Ticket tables on Base.metadata.

config = context.config

target_metadata: MetaData = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    existing_connection = config.attributes.get("connection")
    if isinstance(existing_connection, Connection):
        do_run_migrations(existing_connection)
        return

    asyncio.run(run_async_migrations())


async def run_async_migrations() -> None:
    connectable = create_async_engine(_database_url(), poolclass=pool.NullPool)

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


def do_run_migrations(connection: Connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        render_as_batch=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def _database_url() -> str:
    configured = config.get_main_option("sqlalchemy.url")
    if configured:
        return configured

    return Settings().database_url


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
