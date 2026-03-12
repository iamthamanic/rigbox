"""
Engine status: Blender (reported by worker via Redis). Optional: start worker (local dev).
ComfyUI: run workflow (e.g. 2D→3D) on user's ComfyUI instance.
Fully automated: ensures Redis (via Docker if needed), venv + deps, then starts worker.
"""
import json
import logging
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.config import settings
from src.engine.comfy_client import (
    extract_output_images,
    inject_image_into_workflow,
    load_workflow,
    submit_prompt,
    upload_image,
    view_url,
    wait_for_completion,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/engine", tags=["engine"])

REDIS_BLENDER_STATUS_KEY = "rigbox:blender_status"
REDIS_CONTAINER_NAME = "rigbox-redis"
WORKER_STDERR_LOG = ".worker-stderr.log"
WORKER_STDERR_MAX_BYTES = 8000


def _get_redis():
    import redis
    return redis.Redis.from_url(settings.redis_url, decode_responses=True)


def _redis_reachable() -> bool:
    try:
        r = _get_redis()
        r.ping()
        return True
    except Exception:
        return False


def _ensure_redis() -> None:
    """Ensure Redis is running. If not reachable and URL is localhost, try to start via Docker."""
    if _redis_reachable():
        return
    parsed = urlparse(settings.redis_url)
    host = (parsed.hostname or "localhost").lower()
    if host not in ("localhost", "127.0.0.1"):
        raise HTTPException(
            status_code=503,
            detail="Redis ist nicht erreichbar. Rigbox startet Redis nur bei localhost. Bitte Redis starten oder REDIS_URL anpassen.",
        )
    logger.info("Redis nicht erreichbar – starte Redis per Docker...")
    for attempt, docker_cmd in enumerate([
        ["docker", "start", REDIS_CONTAINER_NAME],
        ["docker", "run", "-d", "-p", "6379:6379", "--name", REDIS_CONTAINER_NAME, "redis:alpine"],
    ]):
        try:
            subprocess.run(docker_cmd, capture_output=True, text=True, timeout=30)
            for _ in range(15):
                time.sleep(1)
                if _redis_reachable():
                    logger.info("Redis läuft.")
                    return
            if attempt == 1:
                raise HTTPException(
                    status_code=503,
                    detail="Redis-Container gestartet, aber Verbindung schlägt fehl. Bitte Docker prüfen und erneut auf „Worker starten“ klicken.",
                )
        except subprocess.TimeoutExpired:
            pass
        except FileNotFoundError:
            raise HTTPException(
                status_code=503,
                detail="Docker nicht gefunden. Bitte Docker installieren und starten, dann erneut auf „Worker starten“ klicken.",
            ) from None
        except HTTPException:
            raise
        except Exception as e:
            logger.exception("Docker Redis start failed: %s", e)
    raise HTTPException(
        status_code=503,
        detail="Redis konnte nicht gestartet werden. Bitte Docker installieren und starten, dann erneut auf „Worker starten“ klicken.",
    )


def _worker_blender_dir() -> Optional[Path]:
    """Path to apps/worker-blender. Env WORKER_BLENDER_DIR or default: sibling of apps/api."""
    if settings.worker_blender_dir:
        p = Path(settings.worker_blender_dir)
        return p if p.is_dir() else None
    try:
        # .../apps/api/src/engine/router.py -> apps/
        apps_dir = Path(__file__).resolve().parent.parent.parent.parent
        wb = apps_dir / "worker-blender"
        return wb if wb.is_dir() else None
    except Exception:
        return None


@router.get("/blender-status")
async def get_blender_status():
    """
    Returns Blender status reported by worker-blender (set on worker startup).
    - reported: true = worker has written to Redis; false = worker not started or Redis unreachable.
    - When reported=true: found = Blender binary found on worker machine, version = parsed version.
    """
    try:
        r = _get_redis()
        raw = r.get(REDIS_BLENDER_STATUS_KEY)
        if raw:
            data = json.loads(raw)
            return {
                "reported": True,
                "found": bool(data.get("found")),
                "version": data.get("version") or None,
            }
    except Exception as e:
        logger.warning("Failed to read blender status from Redis: %s", e)
    return {"reported": False, "found": False, "version": None}


@router.get("/worker-last-log")
async def get_worker_last_log():
    """
    Last stderr output of the Blender worker (from the most recent start).
    Used to show exact error when worker does not report to Redis.
    """
    wdir = _worker_blender_dir()
    if not wdir:
        return {"log": None}
    log_path = wdir / WORKER_STDERR_LOG
    if not log_path.is_file():
        return {"log": None}
    try:
        with open(log_path, "r", encoding="utf-8", errors="replace") as f:
            f.seek(0, 2)
            size = f.tell()
            f.seek(max(0, size - WORKER_STDERR_MAX_BYTES))
            text = f.read()
        return {"log": text.strip() or None}
    except Exception as e:
        logger.warning("Failed to read worker log: %s", e)
        return {"log": None}


def _ensure_worker_venv(wdir: Path) -> None:
    """Create .venv in wdir and install requirements.txt if .venv does not exist."""
    venv_dir = wdir / ".venv"
    if venv_dir.is_dir():
        return
    logger.info("Creating venv in %s", wdir)
    subprocess.run(
        [sys.executable, "-m", "venv", ".venv"],
        cwd=str(wdir),
        check=True,
        capture_output=True,
        timeout=120,
    )
    req_file = wdir / "requirements.txt"
    if not req_file.is_file():
        raise HTTPException(
            status_code=503,
            detail="Worker-Dateien fehlen. Bitte Installation prüfen und erneut auf „Worker starten“ klicken.",
        )
    pip_exe = venv_dir / "bin" / "pip"
    if not pip_exe.is_file():
        pip_exe = venv_dir / "Scripts" / "pip.exe"  # Windows
    if not pip_exe.is_file():
        raise HTTPException(
            status_code=503,
            detail="Setup fehlgeschlagen. Bitte erneut auf „Worker starten“ klicken.",
        )
    logger.info("Installing worker-blender dependencies (kann etwas dauern)...")
    result = subprocess.run(
        [str(pip_exe), "install", "-r", "requirements.txt"],
        cwd=str(wdir),
        capture_output=True,
        text=True,
        timeout=300,
    )
    if result.returncode != 0:
        err = (result.stderr or result.stdout or "").strip() or "Unbekannter Fehler"
        logger.error("pip install failed: %s", err)
        raise HTTPException(
            status_code=500,
            detail="Abhängigkeiten konnten nicht installiert werden. Bitte Internetverbindung und erneut „Worker starten“ prüfen.",
        )
    logger.info("Worker-blender venv bereit.")


@router.post("/start-blender-worker")
async def start_blender_worker():
    """
    Start the Blender Celery worker. Fully automated: ensures Redis (Docker), venv + deps, then worker.
    """
    wdir = _worker_blender_dir()
    if not wdir:
        raise HTTPException(
            status_code=503,
            detail="Rigbox konnte den Worker-Ordner nicht finden. Bitte Installation prüfen und erneut versuchen.",
        )
    _ensure_redis()
    _ensure_worker_venv(wdir)
    venv_bin = wdir / ".venv" / "bin"
    celery_exe = venv_bin / "celery"
    py_exe = venv_bin / "python"
    if not celery_exe.is_file():
        celery_exe = venv_bin / "celery.exe"
    if not py_exe.is_file():
        py_exe = venv_bin / "python.exe"
    if celery_exe.is_file():
        cmd = [str(celery_exe), "-A", "src.celery_app", "worker", "-l", "info"]
    elif py_exe.is_file():
        cmd = [str(py_exe), "-m", "celery", "-A", "src.celery_app", "worker", "-l", "info"]
    else:
        raise HTTPException(
            status_code=503,
            detail="Worker-Setup unvollständig. Bitte erneut auf „Worker starten“ klicken.",
        )
    env = os.environ.copy()
    env["PYTHONPATH"] = str(wdir)
    stderr_path = wdir / WORKER_STDERR_LOG
    try:
        with open(stderr_path, "w", encoding="utf-8") as stderr_file:
            stderr_file.write(f"Worker start (PID wird nach Start gesetzt)\n")
        with open(stderr_path, "a", encoding="utf-8") as stderr_file:
            proc = subprocess.Popen(
                cmd,
                cwd=str(wdir),
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=stderr_file,
                start_new_session=True,
            )
            stderr_file.write(f"Started PID {proc.pid}\n")
        logger.info("Started blender worker PID %s in %s", proc.pid, wdir)
        return {"ok": True, "message": "Worker wird gestartet.", "pid": proc.pid}
    except Exception as e:
        logger.exception("Failed to start blender worker")
        raise HTTPException(
            status_code=500,
            detail="Worker konnte nicht gestartet werden. Bitte Docker und Blender prüfen und erneut auf „Worker starten“ klicken.",
        ) from e


# --- ComfyUI run workflow ---


class ComfyRunWorkflowInputs(BaseModel):
    """Inputs for a ComfyUI workflow. For 2d_to_3d, image_url is used to upload and inject into LoadImage node."""

    image_url: Optional[str] = None


class ComfyRunWorkflowBody(BaseModel):
    """Body for POST /engine/comfy/run-workflow. comfy_url comes from frontend (user's ComfyUI URL)."""

    comfy_url: str
    workflow_id: str = "2d_to_3d"
    inputs: Optional[ComfyRunWorkflowInputs] = None


@router.post("/comfy/run-workflow")
async def comfy_run_workflow(body: ComfyRunWorkflowBody):
    """
    Run a ComfyUI workflow (e.g. 2d_to_3d) on the user's ComfyUI instance.
    Frontend sends comfy_url (from engine settings) and optional inputs (e.g. image_url for 2D→3D).
    Workflow JSON is loaded from repo; image is uploaded to ComfyUI and injected into the workflow.
    Returns prompt_id, status, and output image view URLs.
    """
    base_url = (body.comfy_url or "").strip()
    if not base_url:
        raise HTTPException(status_code=400, detail="comfy_url ist erforderlich.")
    workflow_id = (body.workflow_id or "2d_to_3d").strip() or "2d_to_3d"

    try:
        workflow = load_workflow(workflow_id)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e

    image_filename: Optional[str] = None
    if body.inputs and body.inputs.image_url:
        image_url = body.inputs.image_url.strip()
        if not image_url:
            raise HTTPException(status_code=400, detail="image_url darf nicht leer sein.")
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                r = await client.get(image_url)
                r.raise_for_status()
                image_bytes = r.content
        except Exception as e:
            logger.warning("Failed to download image from %s: %s", image_url, e)
            raise HTTPException(
                status_code=400,
                detail="Bild konnte nicht von image_url geladen werden. Bitte URL prüfen.",
            ) from e
        if not image_bytes:
            raise HTTPException(status_code=400, detail="Bild ist leer.")
        try:
            image_filename = await upload_image(base_url, image_bytes, filename="rigbox_input.png")
        except Exception as e:
            logger.warning("ComfyUI upload failed: %s", e)
            raise HTTPException(
                status_code=502,
                detail="ComfyUI: Bild-Upload fehlgeschlagen. Ist ComfyUI erreichbar unter " + base_url + "?",
            ) from e
        workflow = inject_image_into_workflow(workflow, image_filename)

    try:
        prompt_id = await submit_prompt(base_url, workflow)
    except Exception as e:
        logger.warning("ComfyUI submit_prompt failed: %s", e)
        raise HTTPException(
            status_code=502,
            detail="ComfyUI: Workflow konnte nicht gestartet werden. " + str(e),
        ) from e

    try:
        history_entry = await wait_for_completion(base_url, prompt_id)
    except TimeoutError as e:
        raise HTTPException(status_code=504, detail=str(e)) from e
    except Exception as e:
        logger.warning("ComfyUI wait_for_completion failed: %s", e)
        raise HTTPException(status_code=502, detail="ComfyUI: Abfrage des Ergebnisses fehlgeschlagen.") from e

    images = extract_output_images(history_entry)
    outputs: list[dict[str, Any]] = []
    for img in images:
        outputs.append({
            **img,
            "view_url": view_url(base_url, img["filename"], img.get("subfolder", ""), img.get("type", "output")),
        })

    return {
        "prompt_id": prompt_id,
        "status": "completed",
        "outputs": outputs,
    }
