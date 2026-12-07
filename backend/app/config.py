import secrets
from functools import lru_cache
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "RAJ ASSOCIATES AI Real Estate"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_PREFIX: str = "/api"

    # Database: SQLite by default for zero-dependency local dev; PostgreSQL+PostGIS in production
    DATABASE_URL: str = "sqlite:///./raj_associates.db"
    REDIS_URL: str = "redis://localhost:6379/0"

    # Auth / Security (ephemeral secret in dev if JWT_SECRET env var is omitted)
    JWT_SECRET: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # AI Infrastructure (configurable provider: "local" | "ollama" | "openai")
    LLM_PROVIDER: str = "local"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "llama3.2"

    # External Integrations (configured via environment variables)
    WHATSAPP_VERIFY_TOKEN: str = ""
    PAYMENT_PROVIDER_IN: str = "razorpay"
    PAYMENT_PROVIDER_AE: str = "network_international"
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    MAPS_PROVIDER: str = "openstreetmap"
    STORAGE_PROVIDER: str = "local"
    UPLOAD_DIR: str = "./uploads"

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
