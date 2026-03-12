"""
ComfyUI HTTP API client: upload image, submit workflow, poll history.
Used by the engine router to run workflows (e.g. 2D→3D) on the user's ComfyUI instance.
"""
import asyncio
import json
import logging
import time
from pathlib import Path
from typing import Any, Optional

import httpx

logger = logging.getLogger(__name__)

WORKFLOWS_DIR = Path(__file__).resolve().parent / "workflows"
DEFAULT_TIMEOUT = 60.0
POLL_INTERVAL = 0.5
POLL_MAX_WAIT = 300.0


def _base(base_url: str) -> str:
    return base_url.rstrip("/")


def load_workflow(workflow_id: str) -> dict[str, Any]:
    """Load workflow JSON by id (e.g. '2d_to_3d'). File: workflows/{workflow_id}.json."""
    path = WORKFLOWS_DIR / f"{workflow_id}.json"
    if not path.is_file():
        raise FileNotFoundError(f"Workflow nicht gefunden: {workflow_id}")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def inject_image_into_workflow(workflow: dict[str, Any], image_filename: str) -> dict[str, Any]:
    """
    Find first LoadImage node and set its 'image' input to image_filename.
    Returns a copy so the original is not mutated.
    """
    out = json.loads(json.dumps(workflow))
    for node_id, node in out.items():
        if isinstance(node, dict) and node.get("class_type") == "LoadImage":
            if "inputs" in node and "image" in node["inputs"]:
                node["inputs"]["image"] = image_filename
                return out
    logger.warning("No LoadImage node found in workflow; image not injected")
    return out


async def upload_image(
    base_url: str,
    image_bytes: bytes,
    filename: str = "rigbox_input.png",
    timeout: float = DEFAULT_TIMEOUT,
) -> str:
    """
    Upload image to ComfyUI via POST /upload/image. Returns the filename ComfyUI uses.
    """
    url = f"{_base(base_url)}/upload/image"
    files = {"image": (filename, image_bytes)}
    async with httpx.AsyncClient(timeout=timeout) as client:
        r = await client.post(url, files=files)
        r.raise_for_status()
        # ComfyUI may return JSON with "name" or we use the filename we sent
        try:
            data = r.json()
            return data.get("name", filename)
        except Exception:
            return filename


async def submit_prompt(
    base_url: str,
    workflow: dict[str, Any],
    timeout: float = DEFAULT_TIMEOUT,
) -> str:
    """
    POST workflow to ComfyUI /prompt. Returns prompt_id.
    """
    url = f"{_base(base_url)}/prompt"
    body = {"prompt": workflow}
    async with httpx.AsyncClient(timeout=timeout) as client:
        r = await client.post(url, json=body)
        r.raise_for_status()
        data = r.json()
    if "error" in data:
        raise RuntimeError(data.get("node_errors") or data["error"])
    return data["prompt_id"]


async def get_history(
    base_url: str,
    prompt_id: str,
    timeout: float = DEFAULT_TIMEOUT,
) -> dict[str, Any]:
    """GET /history/{prompt_id}. Returns raw history entry for that prompt."""
    url = f"{_base(base_url)}/history/{prompt_id}"
    async with httpx.AsyncClient(timeout=timeout) as client:
        r = await client.get(url)
        r.raise_for_status()
        data = r.json()
    # Local ComfyUI: response is { prompt_id: { outputs: {...}, ... } }
    return data.get(prompt_id, data)


async def wait_for_completion(
    base_url: str,
    prompt_id: str,
    poll_interval: float = POLL_INTERVAL,
    max_wait: float = POLL_MAX_WAIT,
    timeout: float = DEFAULT_TIMEOUT,
) -> dict[str, Any]:
    """Poll /history until the prompt appears (completed). Returns history entry."""
    deadline = time.monotonic() + max_wait
    while time.monotonic() < deadline:
        hist = await get_history(base_url, prompt_id, timeout=timeout)
        if hist:
            return hist
        await asyncio.sleep(poll_interval)
    raise TimeoutError(f"ComfyUI workflow {prompt_id} did not complete within {max_wait}s")


def extract_output_images(history_entry: dict[str, Any]) -> list[dict[str, Any]]:
    """
    From ComfyUI history entry, collect output images (filename, subfolder, type).
    history_entry typically has "outputs": { node_id: { "images": [ {"filename": "...", "subfolder": "...", "type": "output"} ], "gifs": [...] } }.
    """
    images: list[dict[str, Any]] = []
    outputs = history_entry.get("outputs", {})
    for _node_id, out in outputs.items():
        if not isinstance(out, dict):
            continue
        for item in out.get("images", []):
            if isinstance(item, dict) and item.get("filename"):
                images.append({
                    "filename": item["filename"],
                    "subfolder": item.get("subfolder", ""),
                    "type": item.get("type", "output"),
                })
    return images


def view_url(base_url: str, filename: str, subfolder: str = "", type_: str = "output") -> str:
    """Build ComfyUI /view URL for an output image."""
    base = _base(base_url)
    params = f"filename={filename}&subfolder={subfolder}&type={type_}"
    return f"{base}/view?{params}"
