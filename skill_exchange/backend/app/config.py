from typing import List, Optional, Union
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


DEFAULT_DEV_SECRET_KEYS = {
    "dev_secret_key_change_in_production",
    "replace_with_a_secure_random_secret_key_for_jwt",
    "change-me",
    "secret",
}


def normalize_database_url(url: str, ssl_mode: Optional[str] = None) -> str:
    """
    Normalize PostgreSQL URLs for SQLAlchemy 2.x and Neon PostgreSQL SSL.
    - Converts legacy 'postgres://' scheme to 'postgresql://'
    - Appends 'sslmode=require' for remote PostgreSQL hosts when not already set
    """
    cleaned = url.strip()
    if cleaned.startswith("postgres://"):
        cleaned = "postgresql://" + cleaned[len("postgres://"):]

    if not cleaned.startswith("postgresql"):
        return cleaned

    parsed = urlparse(cleaned)
    hostname = (parsed.hostname or "").lower()
    is_local = hostname in {"localhost", "127.0.0.1", "::1", ""}

    query_params = dict(parse_qsl(parsed.query, keep_blank_values=True))
    if "sslmode" not in query_params:
        if ssl_mode:
            query_params["sslmode"] = ssl_mode
        elif not is_local:
            query_params["sslmode"] = "require"

    new_query = urlencode(query_params)
    return urlunparse(parsed._replace(query=new_query))


class Settings(BaseSettings):
    PROJECT_NAME: str = "Skill Exchange Platform"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"
    AUTO_INIT_DB: bool = True

    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/skill_exchange_db"
    DB_SSL_MODE: Optional[str] = None
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_TIMEOUT: int = 30
    DB_POOL_RECYCLE: int = 300

    SECRET_KEY: str = "dev_secret_key_change_in_production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    JITSI_DOMAIN: str = "meet.jit.si"

    FRONTEND_URL: Optional[str] = None
    CORS_ORIGIN_REGEX: Optional[str] = None
    BACKEND_CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Union[List[str], str, None]) -> List[str]:
        if value is None:
            return []
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                import json
                parsed = json.loads(raw)
                return [str(origin).strip().rstrip("/") for origin in parsed if str(origin).strip()]
            return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
        return [str(origin).strip().rstrip("/") for origin in value if str(origin).strip()]

    @field_validator("FRONTEND_URL", mode="before")
    @classmethod
    def normalize_frontend_url(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip().rstrip("/")
        if not cleaned:
            return None
        parsed = urlparse(cleaned)
        if parsed.scheme and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}"
        return cleaned

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str, info) -> str:
        cleaned = (value or "").strip()
        env = str(info.data.get("ENVIRONMENT", "development")).strip().lower()
        if env == "production" and (not cleaned or cleaned in DEFAULT_DEV_SECRET_KEYS or len(cleaned) < 16):
            raise ValueError(
                "SECRET_KEY must be set to a strong secret (at least 16 characters) in production."
            )
        return cleaned

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.strip().lower() == "production"

    @property
    def normalized_database_url(self) -> str:
        return normalize_database_url(self.DATABASE_URL, ssl_mode=self.DB_SSL_MODE)

    @property
    def cors_origins(self) -> List[str]:
        origins = list(self.BACKEND_CORS_ORIGINS) if isinstance(self.BACKEND_CORS_ORIGINS, list) else []
        if self.FRONTEND_URL and self.FRONTEND_URL not in origins:
            origins.append(self.FRONTEND_URL)
        return origins


settings = Settings()
