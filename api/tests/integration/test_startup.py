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
