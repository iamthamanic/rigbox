from celery import Celery

REDIS_URL = "redis://localhost:6379/0"

app = Celery(
    "worker_comfy",
    broker=REDIS_URL,
    backend=REDIS_URL,
    include=["src.tasks"],
)
app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
)
