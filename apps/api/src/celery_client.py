"""
Celery client for sending tasks to worker-blender. Same broker as worker; tasks by name.
"""
from celery import Celery

from src.config import settings

app = Celery(
    "rigbox_api",
    broker=settings.redis_url,
    backend=settings.redis_url,
)
app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
)

TASK_RENDER_PASSES = "worker_blender.src.tasks.render_passes"
TASK_BUILD_PREVIEW = "worker_blender.src.tasks.build_preview"


def send_render_passes(shot_id: int, payload: dict) -> str:
    """Send render_passes task; returns Celery task_id."""
    result = app.send_task(TASK_RENDER_PASSES, args=[shot_id], kwargs={"payload": payload})
    return result.id


def send_build_preview(shot_id: int, payload: dict) -> str:
    """Send build_preview task; returns Celery task_id."""
    result = app.send_task(TASK_BUILD_PREVIEW, args=[shot_id], kwargs={"payload": payload})
    return result.id
