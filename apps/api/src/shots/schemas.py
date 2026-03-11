"""Shot CRUD and ShotSpec schemas. ShotSpec is the Blender scene-build contract."""
from typing import Optional

from pydantic import BaseModel


# --- ShotSpec: layout/camera/duration for Blender scene build (aligned with frontend editorStore) ---
class InstanceSpec(BaseModel):
    id: str
    masterId: int
    position: tuple[float, float, float] = (0, 0, 0)
    rotation: tuple[float, float, float] = (0, 0, 0)
    scale: tuple[float, float, float] = (1, 1, 1)


class CameraSpec(BaseModel):
    position: tuple[float, float, float] = (0, 5, 10)
    target: tuple[float, float, float] = (0, 0, 0)


class ShotSpecSchema(BaseModel):
    """Formal schema for shot.spec JSONB used by API and worker-blender."""
    instances: list[InstanceSpec] = []
    camera: Optional[CameraSpec] = None
    duration: float = 5.0
    fps: float = 24.0


# --- CRUD ---
class ShotCreate(BaseModel):
    sequence_id: int
    name: str
    status: str = "draft"
    spec: Optional[dict] = None


class ShotUpdate(BaseModel):
    name: Optional[str] = None
    status: Optional[str] = None
    spec: Optional[dict] = None


class ShotRead(BaseModel):
    id: int
    sequence_id: int
    name: str
    status: str
    spec: Optional[dict] = None
    created_at: str

    class Config:
        from_attributes = True
