"""
Application settings loaded from environment variables (or .env).

Pydantic-settings validates every value at startup — the app refuses
to start if a required variable is missing.

Import the singleton:
    from app.config.settings import settings
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # ── Application ───────────────────────────────────────────────────────
    app_name: str = "Synapse"
    environment: str = "development"
    debug: bool = False
    api_prefix: str = "/api/v1"

    # ── DynamoDB ──────────────────────────────────────────────────────────
    # Table name for the single-table design.
    dynamodb_table_name: str = "synapse"

    # AWS region. Always required, even for DynamoDB Local.
    aws_region: str = "us-east-1"

    # For production on AWS these can be left empty — boto3 will pick up
    # the IAM role attached to the EC2/ECS task automatically.
    # For DynamoDB Local in dev, set them to any non-empty string.
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""

    # Leave empty in production. Set to http://localhost:8001 for DynamoDB Local.
    aws_endpoint_url: str = ""

    # ── LLM Providers ─────────────────────────────────────────────────────
    llm_provider: str = "groq"
    groq_api_key: str = ""
    gemini_api_key: str = ""
    openai_api_key: str = ""

    # ── Authentication ─────────────────────────────────────────────────────
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24  # 24 hours

    # ── CORS ──────────────────────────────────────────────────────────────
    cors_origins: list[str] = ["*"]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance. Only reads .env once."""
    return Settings()


settings = get_settings()
