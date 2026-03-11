"""
Blender worker tasks: download GLBs, build scene, render passes or preview, upload to S3.
Payload: { "spec": ShotSpec, "glb_urls": { masterId: url } }. Optional: resolution, passes.
"""
import json
import logging
import os
import subprocess
import tempfile
from pathlib import Path
from typing import List, Optional

import httpx

from src.celery_app import RESOLVED_BLENDER_BINARY, app
from src.config import settings

logger = logging.getLogger(__name__)

# Path to Blender script (relative to worker-blender app root)
SCRIPT_DIR = Path(__file__).resolve().parent.parent
BUILD_SCRIPT = SCRIPT_DIR / "scripts" / "build_and_render.py"


def _s3_client():
    import boto3
    from botocore.config import Config
    kwargs = {"region_name": settings.s3_region, "config": Config(signature_version="s3v4")}
    if settings.s3_endpoint_url:
        kwargs["endpoint_url"] = settings.s3_endpoint_url
    return boto3.client(
        "s3",
        aws_access_key_id=settings.s3_access_key or None,
        aws_secret_access_key=settings.s3_secret_key or None,
        **kwargs,
    )


def _upload_file(local_path: Path, storage_key: str, mime_type: Optional[str] = None) -> None:
    if not settings.s3_bucket:
        logger.warning("s3_bucket not set; skip upload %s", storage_key)
        return
    extra = {}
    if mime_type:
        extra["ContentType"] = mime_type
    _s3_client().upload_file(str(local_path), settings.s3_bucket, storage_key, ExtraArgs=extra)


def _download_glbs(glb_urls: dict) -> dict:
    """Download each URL to a temp file; return glb_paths { str(master_id): path }."""
    glb_paths = {}
    with tempfile.TemporaryDirectory(prefix="rigbox_glb_") as tmp:
        for master_id, url in glb_urls.items():
            try:
                r = httpx.get(url, timeout=60.0)
                r.raise_for_status()
                path = os.path.join(tmp, f"{master_id}.glb")
                with open(path, "wb") as f:
                    f.write(r.content)
                glb_paths[str(master_id)] = path
            except Exception as e:
                logger.warning("Download glb %s failed: %s", url, e)
        # Keep temp dir alive by copying to a non-TemporaryDirectory that we delete later
        # Actually we need the files to exist when Blender runs; so we use a single temp dir
        # that we pass through and delete at the end of the task. So don't use TemporaryDirectory
        # here but create a dir and return it with paths - caller will delete.
    return glb_paths


def _run_blender(spec_path: str, output_dir: str, mode: str, passes: List[str], width: int, height: int, samples: int) -> None:
    blender_bin = RESOLVED_BLENDER_BINARY or settings.blender_binary
    cmd = [
        blender_bin,
        "--background",
        "--python", str(BUILD_SCRIPT),
        "--",
        "--spec", spec_path,
        "--output-dir", output_dir,
        "--mode", mode,
        "--width", str(width),
        "--height", str(height),
        "--samples", str(samples),
    ]
    if mode == "passes":
        cmd.extend(["--passes", ",".join(passes)])
    logger.info("Running: %s", " ".join(cmd))
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    if result.returncode != 0:
        logger.error("Blender stderr: %s", result.stderr)
        raise RuntimeError(f"Blender failed: {result.stderr or result.stdout}")


@app.task(bind=True)
def render_passes(self, shot_id: int, payload: dict) -> dict:
    """
    Build scene from payload (spec + glb_urls), render passes, upload to S3.
    Returns { shot_id, status, artifacts: [ { type, storage_key } ] }.
    """
    spec = payload.get("spec", {})
    glb_urls = payload.get("glb_urls", {})
    resolution = payload.get("resolution", {})
    width = resolution.get("width", 640)
    height = resolution.get("height", 480)
    passes_list = payload.get("passes", ["rgb"])
    if isinstance(passes_list, str):
        passes_list = [p.strip() for p in passes_list.split(",") if p.strip()]
    samples = payload.get("samples", 32)

    artifacts = []
    with tempfile.TemporaryDirectory(prefix="rigbox_render_") as workdir:
        # Download GLBs into workdir so they persist for Blender run
        glb_paths = {}
        for master_id, url in glb_urls.items():
            try:
                r = httpx.get(url, timeout=60.0)
                r.raise_for_status()
                path = os.path.join(workdir, f"{master_id}.glb")
                with open(path, "wb") as f:
                    f.write(r.content)
                glb_paths[str(master_id)] = path
            except Exception as e:
                logger.warning("Download glb %s failed: %s", url, e)

        data = {"spec": spec, "glb_paths": glb_paths}
        spec_path = os.path.join(workdir, "spec.json")
        with open(spec_path, "w") as f:
            json.dump(data, f, indent=0)

        output_dir = os.path.join(workdir, "out")
        os.makedirs(output_dir, exist_ok=True)
        _run_blender(spec_path, output_dir, "passes", passes_list, width, height, samples)

        # Upload outputs: rgb.png, depth.png, object_id.png (if present)
        key_prefix = f"shots/{shot_id}/passes"
        mime = "image/png"
        for name in passes_list:
            fname = f"{name}.png"
            path = os.path.join(output_dir, fname)
            if os.path.isfile(path):
                storage_key = f"{key_prefix}/{fname}"
                _upload_file(Path(path), storage_key, mime)
                artifacts.append({"type": f"pass_{name}", "storage_key": storage_key})

    return {"shot_id": shot_id, "status": "success", "artifacts": artifacts}


@app.task(bind=True)
def build_preview(self, shot_id: int, payload: dict) -> dict:
    """
    Build scene, render single frame (low samples), upload preview to S3.
    Returns { shot_id, status, artifacts: [ { type, storage_key } ] }.
    """
    spec = payload.get("spec", {})
    glb_urls = payload.get("glb_urls", {})
    resolution = payload.get("resolution", {})
    width = resolution.get("width", 320)
    height = resolution.get("height", 240)
    samples = payload.get("samples", 4)

    artifacts = []
    with tempfile.TemporaryDirectory(prefix="rigbox_preview_") as workdir:
        glb_paths = {}
        for master_id, url in glb_urls.items():
            try:
                r = httpx.get(url, timeout=60.0)
                r.raise_for_status()
                path = os.path.join(workdir, f"{master_id}.glb")
                with open(path, "wb") as f:
                    f.write(r.content)
                glb_paths[str(master_id)] = path
            except Exception as e:
                logger.warning("Download glb %s failed: %s", url, e)

        data = {"spec": spec, "glb_paths": glb_paths}
        spec_path = os.path.join(workdir, "spec.json")
        with open(spec_path, "w") as f:
            json.dump(data, f, indent=0)

        output_dir = os.path.join(workdir, "out")
        os.makedirs(output_dir, exist_ok=True)
        _run_blender(spec_path, output_dir, "preview", [], width, height, samples)

        preview_path = os.path.join(output_dir, "preview.png")
        if os.path.isfile(preview_path):
            storage_key = f"shots/{shot_id}/preview.png"
            _upload_file(Path(preview_path), storage_key, "image/png")
            artifacts.append({"type": "preview", "storage_key": storage_key})

    return {"shot_id": shot_id, "status": "success", "artifacts": artifacts}
