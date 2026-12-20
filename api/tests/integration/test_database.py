import asyncio
from pathlib import Path

from sqlalchemy import text

from helpdesk.core.database import open_database, write_transaction


async def test_every_connection_applies_wal_foreign_keys_busy_timeout_and_synchronous(
    tmp_path: Path,
) -> None:
    database = open_database(f"sqlite+aiosqlite:///{tmp_path / 'pragmas.db'}")

    try:
        async with database.session_factory() as session:
            journal_mode = (await session.execute(text("PRAGMA journal_mode"))).scalar_one()
            foreign_keys = (await session.execute(text("PRAGMA foreign_keys"))).scalar_one()
            busy_timeout = (await session.execute(text("PRAGMA busy_timeout"))).scalar_one()
            synchronous = (await session.execute(text("PRAGMA synchronous"))).scalar_one()
    finally:
        await database.dispose()

    assert str(journal_mode).lower() == "wal"
    assert foreign_keys == 1
    assert busy_timeout == 5000
    assert synchronous == 1


async def test_write_transaction_serializes_concurrent_read_then_write_updates(
    tmp_path: Path,
) -> None:
    database = open_database(f"sqlite+aiosqlite:///{tmp_path / 'concurrent.db'}")

    try:
        async with database.session_factory() as setup_session, write_transaction(setup_session):
            await setup_session.execute(
                text("CREATE TABLE counters (id INTEGER PRIMARY KEY, value INTEGER NOT NULL)")
            )
            await setup_session.execute(text("INSERT INTO counters (id, value) VALUES (1, 0)"))

        observed_before_write: list[int] = []

        async def increment_counter() -> None:
            async with database.session_factory() as session, write_transaction(session):
                result = await session.execute(text("SELECT value FROM counters WHERE id = 1"))
                current_value = int(result.scalar_one())
                observed_before_write.append(current_value)

                await asyncio.sleep(0.05)

                await session.execute(
                    text("UPDATE counters SET value = :next_value WHERE id = 1"),
                    {"next_value": current_value + 1},
                )

        await asyncio.gather(increment_counter(), increment_counter())

        async with database.session_factory() as verify_session:
            final_value = (
                await verify_session.execute(text("SELECT value FROM counters WHERE id = 1"))
            ).scalar_one()
    finally:
        await database.dispose()

    assert observed_before_write == [0, 1]
    assert final_value == 2
