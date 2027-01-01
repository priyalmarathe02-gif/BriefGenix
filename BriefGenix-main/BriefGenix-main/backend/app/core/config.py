"""Application configuration loaded from environment variables."""

import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"

# Load .env explicitly if present so os.environ and pydantic-settings stay aligned.
if ENV_FILE.exists():
    load_dotenv(dotenv_path=ENV_FILE, override=False)


class Settings(BaseSettings):
    """Runtime settings for the BriefGenix backend."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = Field(default="BriefGenix API", alias="APP_NAME")
    app_version: str = Field(default="0.1.0", alias="APP_VERSION")
    app_env: str = Field(default="development", alias="APP_ENV")
    debug: bool = Field(default=True, alias="DEBUG")
    api_prefix: str = Field(default="/api", alias="API_PREFIX")

    host: str = Field(default="0.0.0.0", alias="HOST")
    port: int = Field(default=8000, alias="PORT")

    cors_origins: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
        alias="CORS_ORIGINS",
    )

    database_url: str = Field(default="sqlite:///./briefgenix.db", alias="DATABASE_URL")
    max_request_chars: int = Field(default=50000, alias="MAX_REQUEST_CHARS")

    ai_provider: str = Field(default="stub", alias="AI_PROVIDER")
    ai_timeout_seconds: int = Field(default=30, alias="AI_TIMEOUT_SECONDS")
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-3.5-flash-lite", alias="GEMINI_MODEL")

    # Authentication & Sessions
    auth_session_cookie_name: str = Field(default="briefgenix_session", alias="AUTH_SESSION_COOKIE_NAME")
    auth_session_ttl_hours: int = Field(default=24, alias="AUTH_SESSION_TTL_HOURS")
    auth_remember_me_days: int = Field(default=30, alias="AUTH_REMEMBER_ME_DAYS")
    auth_reset_token_ttl_minutes: int = Field(default=30, alias="AUTH_RESET_TOKEN_TTL_MINUTES")
    auth_cookie_secure: bool = Field(default=False, alias="AUTH_COOKIE_SECURE")
    frontend_base_url: str = Field(default="http://localhost:3000", alias="FRONTEND_BASE_URL")

    # Outbound Email / SMTP. Delivery is opt-in and disabled by default.
    smtp_enabled: bool = Field(default=False, alias="SMTP_ENABLED")
    smtp_host: str = Field(default="", alias="SMTP_HOST")
    smtp_port: int = Field(default=587, ge=1, le=65535, alias="SMTP_PORT")
    smtp_user: str = Field(default="", alias="SMTP_USER")
    smtp_password: str = Field(default="", alias="SMTP_PASSWORD")
    smtp_from_email: str = Field(default="", alias="SMTP_FROM_EMAIL")
    smtp_use_tls: bool = Field(default=True, alias="SMTP_USE_TLS")

    @model_validator(mode="after")
    def apply_vercel_defaults(self) -> "Settings":
        """Apply safe serverless/PostgreSQL defaults when running on Vercel."""
        if "DATABASE_URL" not in os.environ:
            for candidate_var in ("POSTGRES_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL_NON_POOLING"):
                candidate = os.getenv(candidate_var, "").strip()
                if candidate:
                    self.database_url = candidate
                    break

        if os.getenv("VERCEL") == "1":
            if (
                "DATABASE_URL" not in os.environ
                and self.database_url == "sqlite:///./briefgenix.db"
            ):
                self.database_url = "sqlite:////tmp/briefgenix.db"
            if "AUTH_COOKIE_SECURE" not in os.environ:
                self.auth_cookie_secure = True
            if "APP_ENV" not in os.environ and os.getenv("VERCEL_ENV") == "production":
                self.app_env = "production"
            if "DEBUG" not in os.environ:
                self.debug = False
            if "FRONTEND_BASE_URL" not in os.environ:
                vercel_host = (
                    os.getenv("VERCEL_PROJECT_PRODUCTION_URL", "").strip()
                    or os.getenv("VERCEL_URL", "").strip()
                )
                if vercel_host:
                    self.frontend_base_url = f"https://{vercel_host}"
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        """Return non-empty CORS origin strings including active Vercel hosts."""
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        for env_key in ("VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
            host = os.getenv(env_key, "").strip()
            if host:
                origin = host if host.startswith("http") else f"https://{host}"
                if origin not in origins:
                    origins.append(origin)
        return origins


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
