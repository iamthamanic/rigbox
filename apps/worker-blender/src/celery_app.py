"""
Celery app for Blender worker. Brokers via Redis; tasks run Blender headless.
On worker process init we report Blender version to Redis for API /engine/blender-status.
Searches the system for Blender (PATH + typical install locations) if not in config.
"""
import json
import logging
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import List, Optional, Set, Tuple

import redis
from celery import Celery
from celery.signals import worker_process_init

from src.config import settings

logger = logging.getLogger(__name__)

app = Celery(
    "worker_blender",
    broker=settings.redis_url,
    backend=settings.redis_url,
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

REDIS_BLENDER_STATUS_KEY = "rigbox:blender_status"

# Set at worker init: path to Blender binary (from config or system search). Used by tasks.
RESOLVED_BLENDER_BINARY: Optional[str] = None


def _blender_system_scan() -> List[str]:
    """
    Broader system search for Blender (time-limited). macOS: Spotlight (mdfind).
    Linux: find in common dirs. Windows: dir /s in Program Files.
    """
    candidates: List[str] = []
    try:
        if sys.platform == "darwin":
            # Spotlight: fast, indexes whole system
            out = subprocess.run(
                ["mdfind", "-name", "Blender.app"],
                capture_output=True,
                text=True,
                timeout=15,
            )
            if out.returncode == 0 and out.stdout:
                seen: Set[str] = set()
                for line in out.stdout.strip().split("\n")[:30]:
                    line = line.strip()
                    if not line or line in seen:
                        continue
                    p = Path(line)
                    if p.is_dir() and p.suffix == ".app" and "Blender" in p.name:
                        exe = p / "Contents" / "MacOS" / "Blender"
                        if exe.is_file():
                            candidates.append(str(exe))
                            seen.add(line)
        elif sys.platform.startswith("linux"):
            # find in common install locations (time-limited)
            roots = ["/usr", "/opt", "/snap", "/var/lib/flatpak"]
            home = os.environ.get("HOME")
            if home:
                roots.extend([f"{home}/.local", f"{home}/.local/share/flatpak", f"{home}/.local/bin"])
            for root in roots:
                if not os.path.isdir(root):
                    continue
                try:
                    out = subprocess.run(
                        ["find", root, "-name", "blender", "-type", "f"],
                        capture_output=True,
                        text=True,
                        timeout=10,
                    )
                    if out.returncode == 0 and out.stdout:
                        for line in out.stdout.strip().split("\n")[:15]:
                            path = line.strip()
                            if path and os.path.isfile(path) and os.access(path, os.X_OK):
                                candidates.append(path)
                except (subprocess.TimeoutExpired, FileNotFoundError):
                    continue
        else:
            # Windows: dir /s in Program Files (time-limited)
            pf = os.environ.get("ProgramFiles", "C:\\Program Files")
            try:
                out = subprocess.run(
                    ["cmd", "/c", f'dir /s /b "{pf}\\blender.exe" 2>nul'],
                    capture_output=True,
                    text=True,
                    timeout=20,
                    cwd=os.path.expanduser("~"),
                )
                if out.returncode == 0 and out.stdout:
                    for line in out.stdout.strip().split("\n")[:15]:
                        path = line.strip()
                        if path and path.lower().endswith("blender.exe") and os.path.isfile(path):
                            candidates.append(path)
            except (subprocess.TimeoutExpired, FileNotFoundError):
                pass
    except Exception as e:
        logger.debug("Blender system scan failed: %s", e)
    return candidates


def _blender_candidate_paths() -> List[str]:
    """Candidate paths: config, PATH, fixed locations, then system-wide scan."""
    candidates: List[str] = []
    seen: Set[str] = set()
    def add(p: str) -> None:
        if p and p not in seen:
            seen.add(p)
            candidates.append(p)

    if settings.blender_binary and settings.blender_binary != "blender":
        add(settings.blender_binary)
    path_blender = shutil.which("blender")
    if path_blender:
        add(path_blender)
    add("blender")
    if os.name == "posix":
        if sys.platform == "darwin":
            app_path = "/Applications/Blender.app/Contents/MacOS/Blender"
            if os.path.isfile(app_path):
                add(app_path)
            apps = Path("/Applications")
            if apps.is_dir():
                for d in sorted(apps.iterdir(), reverse=True):
                    if d.is_dir() and "Blender" in d.name and d.suffix == ".app":
                        exe = d / "Contents" / "MacOS" / "Blender"
                        if exe.is_file():
                            add(str(exe))
        else:
            for p in ("/usr/bin/blender", "/usr/local/bin/blender"):
                if os.path.isfile(p):
                    add(p)
            opt = Path("/opt")
            if opt.is_dir():
                for d in sorted(opt.iterdir(), reverse=True):
                    if d.is_dir() and "blender" in d.name.lower():
                        exe = d / "blender"
                        if exe.is_file():
                            add(str(exe))
    else:
        pf = os.environ.get("ProgramFiles", "C:\\Program Files")
        pf64 = os.environ.get("ProgramFiles(x86)", "C:\\Program Files (x86)")
        for base in (pf, pf64):
            p = Path(base) / "Blender Foundation"
            if p.is_dir():
                for d in sorted(p.iterdir(), reverse=True):
                    if d.is_dir() and "Blender" in d.name:
                        exe = d / "blender.exe"
                        if exe.is_file():
                            add(str(exe))
    for path in _blender_system_scan():
        add(path)
    return candidates


def _try_blender_version(binary: str) -> Optional[str]:
    """Run binary --version; return version string if success else None."""
    try:
        out = subprocess.run(
            [binary, "--version"],
            capture_output=True,
            text=True,
            timeout=10,
        )
        if out.returncode != 0:
            return None
        m = re.search(r"Blender\s+([\d.]+)", out.stdout or out.stderr or "", re.I)
        return m.group(1).strip() if m else None
    except Exception:
        return None


def _find_blender_binary() -> Tuple[Optional[str], Optional[str]]:
    """Find Blender on the system. Returns (binary_path, version) or (None, None)."""
    for path in _blender_candidate_paths():
        ver = _try_blender_version(path)
        if ver is not None:
            return path, ver
    return None, None


def _detect_blender_version() -> Tuple[bool, Optional[str]]:
    """Detect Blender (system search + PATH). Returns (found, version)."""
    global RESOLVED_BLENDER_BINARY
    binary, version = _find_blender_binary()
    if binary:
        RESOLVED_BLENDER_BINARY = binary
        return True, version
    RESOLVED_BLENDER_BINARY = None
    return False, None


@worker_process_init.connect
def _report_blender_status(**kwargs):
    found, version = _detect_blender_version()
    payload = {"found": found, "version": version}
    try:
        r = redis.Redis.from_url(settings.redis_url, decode_responses=True)
        r.set(REDIS_BLENDER_STATUS_KEY, json.dumps(payload))
        logger.info("Reported Blender status to Redis: %s", payload)
    except Exception as e:
        logger.warning("Could not write Blender status to Redis: %s", e)
