"""Job and Artifact response schemas."""
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel


class ArtifactRead(BaseModel):
    id: int
    job_id: UUID
    shot_id: Optional[int]
    type: str
    storage_key: str
    mime_type: Optional[str]
    url: Optional[str] = None  # pre-signed or proxy URL when requested

    class Config:
        from_attributes = True


class JobRead(BaseModel):
    id: UUID
    type: str
    status: str
    celery_task_id: Optional[str]
    shot_id: Optional[int]
    payload: Optional[dict]
    result: Optional[dict]
    artifacts: list[ArtifactRead] = []
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True


class JobCreateResponse(BaseModel):
    job_id: UUID
    celery_task_id: str
