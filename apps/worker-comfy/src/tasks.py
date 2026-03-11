from src.celery_app import app


@app.task(bind=True)
def run_workflow(self, workflow_id: str, inputs: dict) -> dict:
    """Stub: would load workflow, inject inputs, call ComfyUI API."""
    return {"workflow_id": workflow_id, "status": "stub", "outputs": []}
