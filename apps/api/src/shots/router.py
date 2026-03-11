"""
Shot CRUD and Blender job triggers (render-passes, preview). Stored in local DB.
"""
from typing import Annotated, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.celery_client import send_build_preview, send_render_passes
from src.core.database import get_db
from src.jobs.models import Artifact, Job
from src.projects.models import Sequence
from src.shots.models import Shot
from src.shots.schemas import ShotCreate, ShotRead, ShotUpdate
from src.jobs.schemas import ArtifactRead, JobCreateResponse
from src.storage import generate_presigned_url
from src.masters.models import Master

router = APIRouter(prefix="/shots", tags=["shots"])


def _shot_read(s: Shot) -> ShotRead:
    return ShotRead(
        id=s.id,
        sequence_id=s.sequence_id,
        name=s.name,
        status=s.status,
        spec=s.spec,
        created_at=s.created_at.isoformat(),
    )


@router.get("/", response_model=list[ShotRead])
async def list_shots(
    db: Annotated[AsyncSession, Depends(get_db)],
    sequence_id: Optional[int] = None,
):
    q = select(Shot).order_by(Shot.created_at.desc())
    if sequence_id is not None:
        q = q.where(Shot.sequence_id == sequence_id)
    result = await db.execute(q)
    shots = result.scalars().all()
    return [_shot_read(s) for s in shots]


@router.post("/", response_model=ShotRead)
async def create_shot(
    body: ShotCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Sequence).where(Sequence.id == body.sequence_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sequence not found")
    shot = Shot(
        sequence_id=body.sequence_id,
        name=body.name,
        status=body.status,
        spec=body.spec,
    )
    db.add(shot)
    await db.flush()
    await db.refresh(shot)
    return _shot_read(shot)


@router.get("/{shot_id}", response_model=ShotRead)
async def get_shot(
    shot_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Shot).where(Shot.id == shot_id))
    shot = result.scalar_one_or_none()
    if not shot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shot not found")
    return _shot_read(shot)


@router.patch("/{shot_id}", response_model=ShotRead)
async def update_shot(
    shot_id: int,
    body: ShotUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Shot).where(Shot.id == shot_id))
    shot = result.scalar_one_or_none()
    if not shot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shot not found")
    if body.name is not None:
        shot.name = body.name
    if body.status is not None:
        shot.status = body.status
    if body.spec is not None:
        shot.spec = body.spec
    await db.flush()
    await db.refresh(shot)
    return _shot_read(shot)


@router.delete("/{shot_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shot(
    shot_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Shot).where(Shot.id == shot_id))
    shot = result.scalar_one_or_none()
    if not shot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shot not found")
    await db.delete(shot)


def _glb_url_from_master_meta(meta: Optional[dict], base_url: str) -> Optional[str]:
    """Resolve GLB URL from master.meta (glb_url or asset_url). Returns absolute URL."""
    if not meta:
        return None
    url = meta.get("glb_url") or meta.get("asset_url")
    if not url or not isinstance(url, str):
        return None
    url = url.strip()
    if url.startswith("http://") or url.startswith("https://"):
        return url
    base = base_url.rstrip("/")
    return f"{base}{url}" if url.startswith("/") else f"{base}/{url}"


async def _build_blender_payload(
    db: AsyncSession, shot: Shot, base_url: str
) -> dict:
    """Build payload { spec, glb_urls } for worker from shot.spec and masters."""
    spec = shot.spec or {}
    instances = spec.get("instances") or []
    master_ids = list({inst.get("masterId") for inst in instances if inst.get("masterId") is not None})
    glb_urls = {}
    if master_ids:
        result = await db.execute(select(Master).where(Master.id.in_(master_ids)))
        for m in result.scalars().all():
            u = _glb_url_from_master_meta(m.meta, base_url)
            if u:
                glb_urls[m.id] = u
    return {"spec": spec, "glb_urls": glb_urls}


@router.post("/{shot_id}/render-passes", response_model=JobCreateResponse)
async def start_render_passes(
    shot_id: int,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    resolution_width: int = 640,
    resolution_height: int = 480,
    passes: str = "rgb,depth,object_id",
):
    """Start Blender render-passes job. Optional body can override resolution/passes later."""
    result = await db.execute(select(Shot).where(Shot.id == shot_id))
    shot = result.scalar_one_or_none()
    if not shot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shot not found")
    base_url = str(request.base_url).rstrip("/")
    payload = await _build_blender_payload(db, shot, base_url)
    payload.setdefault("resolution", {})["width"] = resolution_width
    payload.setdefault("resolution", {})["height"] = resolution_height
    payload["passes"] = [p.strip() for p in passes.split(",") if p.strip()] or ["rgb"]
    task_id = send_render_passes(shot_id, payload)
    job = Job(
        id=uuid4(),
        type="blender_render_passes",
        status="pending",
        celery_task_id=task_id,
        shot_id=shot_id,
        payload=payload,
    )
    db.add(job)
    await db.flush()
    return JobCreateResponse(job_id=job.id, celery_task_id=task_id)


@router.post("/{shot_id}/preview", response_model=JobCreateResponse)
async def start_preview(
    shot_id: int,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Start Blender preview job (single frame, low res)."""
    result = await db.execute(select(Shot).where(Shot.id == shot_id))
    shot = result.scalar_one_or_none()
    if not shot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shot not found")
    base_url = str(request.base_url).rstrip("/")
    payload = await _build_blender_payload(db, shot, base_url)
    payload.setdefault("resolution", {})["width"] = 320
    payload.setdefault("resolution", {})["height"] = 240
    payload["samples"] = 4
    task_id = send_build_preview(shot_id, payload)
    job = Job(
        id=uuid4(),
        type="blender_preview",
        status="pending",
        celery_task_id=task_id,
        shot_id=shot_id,
        payload=payload,
    )
    db.add(job)
    await db.flush()
    return JobCreateResponse(job_id=job.id, celery_task_id=task_id)


@router.get("/{shot_id}/artifacts", response_model=list[ArtifactRead])
async def list_shot_artifacts(
    shot_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """List artifacts for a shot (from all jobs for this shot)."""
    result = await db.execute(
        select(Artifact).where(Artifact.shot_id == shot_id).order_by(Artifact.created_at.desc())
    )
    artifacts = result.scalars().all()
    return [
        ArtifactRead(
            id=a.id,
            job_id=a.job_id,
            shot_id=a.shot_id,
            type=a.type,
            storage_key=a.storage_key,
            mime_type=a.mime_type,
            url=generate_presigned_url(a.storage_key),
        )
        for a in artifacts
    ]
