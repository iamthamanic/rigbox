"""
Rigbox API configuration. Loads from environment; use .env in development.
"""
from pathlib import Path
from typing import List, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # App
    app_name: str = "Rigbox"
    debug: bool = False
    api_prefix: str = "/api"

    # Worker start (optional; for "Worker starten" button in local dev)
    worker_blender_dir: Optional[str] = None

    # Database
    database_url: str = "postgresql+asyncpg://rigbox:rigbox@localhost:5432/rigbox"
    database_url_sync: str = "postgresql://rigbox:rigbox@localhost:5432/rigbox"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # Storage
    s3_endpoint_url: Optional[str] = None
    s3_access_key: str = ""
    s3_secret_key: str = ""
    s3_bucket: str = "rigbox"
    s3_region: str = "us-east-1"

    # Integrations
    blender_worker_url: str = "http://localhost:7004"
    comfyui_url: str = "http://localhost:8188"

    # CORS
    cors_origins: str = "http://localhost:3010,http://localhost:5173"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
