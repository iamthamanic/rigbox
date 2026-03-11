from src.celery_app import app


@app.task(bind=True)
def generate_thumbnail(self, artifact_key: str) -> dict:
    """Stub: would generate thumbnail from video/image."""
    return {"artifact_key": artifact_key, "status": "stub"}
