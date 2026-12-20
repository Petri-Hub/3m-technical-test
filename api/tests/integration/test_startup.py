import sqlite3
from datetime import UTC, datetime
from pathlib import Path

import time_machine
from pydantic import SecretStr

from helpdesk.core.settings import Settings
from helpdesk.startup import run_startup


def test_startup_writes_vacuum_backup_before_migrating_existing_database(
    tmp_path: Path,
) -> None:
    database_path = tmp_path / "helpdesk.db"
    connection = sqlite3.connect(database_path)
    try:
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT NOT NULL)")
        connection.execute("INSERT INTO notes (body) VALUES (?)", ("before migration",))
        connection.commit()
    finally:
        connection.close()

    settings = Settings(
        database_path=database_path,
        session_secret=SecretStr("test-session-secret"),
    )

    with time_machine.travel(datetime(2026, 12, 19, 14, 30, 0, tzinfo=UTC)):
        backup_path = run_startup(settings)

    expected_backup = tmp_path / "backups" / "helpdesk-20261219T143000Z.db"
    assert backup_path == expected_backup
    assert expected_backup.is_file()

    backup_connection = sqlite3.connect(expected_backup)
    try:
        rows = backup_connection.execute("SELECT body FROM notes").fetchall()
    finally:
        backup_connection.close()

    assert rows == [("before migration",)]


def test_startup_skips_backup_when_database_file_does_not_exist_yet(tmp_path: Path) -> None:
    database_path = tmp_path / "data" / "helpdesk.db"
    settings = Settings(
        database_path=database_path,
        session_secret=SecretStr("test-session-secret"),
    )

    backup_path = run_startup(settings)

    assert backup_path is None
    assert database_path.parent.is_dir()
    assert not (database_path.parent / "backups").exists()


def test_startup_seeds_empty_database_when_demo_mode_is_enabled(tmp_path: Path) -> None:
    database_path = tmp_path / "demo-startup.db"
    settings = Settings(
        database_path=database_path,
        demo_mode=True,
        session_secret=SecretStr("test-session-secret"),
    )

    run_startup(settings)
    run_startup(settings)

    connection = sqlite3.connect(database_path)
    try:
        user_count = connection.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        ticket_count = connection.execute("SELECT COUNT(*) FROM tickets").fetchone()[0]
    finally:
        connection.close()

    assert user_count == 9
    assert ticket_count == 60


def test_startup_leaves_database_empty_when_demo_mode_is_disabled(tmp_path: Path) -> None:
    database_path = tmp_path / "prod-startup.db"
    settings = Settings(
        database_path=database_path,
        demo_mode=False,
        session_secret=SecretStr("test-session-secret"),
    )

    run_startup(settings)

    connection = sqlite3.connect(database_path)
    try:
        user_count = connection.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        ticket_count = connection.execute("SELECT COUNT(*) FROM tickets").fetchone()[0]
    finally:
        connection.close()

    assert user_count == 0
    assert ticket_count == 0
