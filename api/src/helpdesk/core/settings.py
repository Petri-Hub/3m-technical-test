from pathlib import Path

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="HELPDESK_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_path: Path = Path("data/helpdesk.db")
    frontend_origin: str = "http://localhost:5173"
    cookie_secure: bool = True
    demo_mode: bool = False
    session_secret: SecretStr = Field(min_length=1)
    forwarded_allow_ips: str = "127.0.0.1"
    otlp_endpoint: str | None = None

    @field_validator("otlp_endpoint", mode="before")
    @classmethod
    def _normalize_otlp_endpoint(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip()
            return stripped or None

        return value

    @property
    def database_url(self) -> str:
        return f"sqlite+aiosqlite:///{self.database_path}"
