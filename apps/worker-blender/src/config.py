"""Worker config: Redis, Blender binary, S3. Load from env."""
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    redis_url: str = "redis://localhost:6379/0"
    blender_binary: str = "blender"
    s3_endpoint_url: Optional[str] = None
    s3_access_key: str = ""
    s3_secret_key: str = ""
    s3_bucket: str = "rigbox"
    s3_region: str = "us-east-1"


settings = Settings()
