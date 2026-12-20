import sqlite3
from datetime import UTC, datetime
from pathlib import Path

from alembic import command
from alembic.config import Config

from helpdesk.core.settings import Settings
from helpdesk.core.telemetry import configure_logging
from helpdesk.seed import run_seed


def run_startup(
    settings: Settings | None = None,
    alembic_ini_path: Path | None = None,
) -> Path | None:
    resolved_settings = settings or Settings()

    backup_path = backup_database(resolved_settings.database_path)
    migrate_database(resolved_settings, alembic_ini_path=alembic_ini_path)
    _seed_for_demo(resolved_settings)

    return backup_path


def backup_database(database_path: Path) -> Path | None:
    if not database_path.exists():
        return None

    backups_dir = database_path.parent / "backups"
    backups_dir.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    backup_path = backups_dir / f"helpdesk-{timestamp}.db"

    connection = sqlite3.connect(database_path)
    try:
        connection.execute("VACUUM INTO ?", (str(backup_path),))
    finally:
        connection.close()

    return backup_path


def migrate_database(settings: Settings, alembic_ini_path: Path | None = None) -> None:
    settings.database_path.parent.mkdir(parents=True, exist_ok=True)

    alembic_config = Config(str(_resolve_alembic_ini(alembic_ini_path)))
    alembic_config.set_main_option("sqlalchemy.url", settings.database_url)

    command.upgrade(alembic_config, "head")


def _seed_for_demo(settings: Settings) -> None:
    if settings.demo_mode:
        run_seed(settings)


def _resolve_alembic_ini(explicit_path: Path | None) -> Path:
    if explicit_path is not None:
        return explicit_path

    candidates = (
        Path.cwd() / "alembic.ini",
        Path(__file__).resolve().parents[2] / "alembic.ini",
    )

    for candidate in candidates:
        if candidate.is_file():
            return candidate

    raise FileNotFoundError("Could not locate alembic.ini")


if __name__ == "__main__":
    configure_logging()
    run_startup()
