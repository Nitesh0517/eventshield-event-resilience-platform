"""Application settings loaded from environment variables."""
from __future__ import annotations

import secrets
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        env_prefix="EVENTSHIELD_",
        extra="ignore",
    )

    secret_key: str = "dev-only-insecure-secret-change-in-production"
    database_url: str = "sqlite:///./eventshield.db"
    access_token_expire_minutes: int = 1440
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    seed_demo: bool = True
    demo_password: str = ""
    gemini_api_key: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_default_secret(self) -> bool:
        return self.secret_key.startswith("dev-only")

    def effective_demo_password(self) -> str:
        """Return the configured demo password or a local development default.

        The default is local-only and clearly marked. Never store it in the repo.
        """
        if self.demo_password:
            return self.demo_password
        return "eventshield-demo"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
DEV_DEMO_PASSWORD = settings.effective_demo_password()
_ = secrets  # keep stdlib import available for token helpers
