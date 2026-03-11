"""
Job list, detail, queue. On GET detail, sync Celery result into DB and create artifacts.
"""
import asyncio
import logging
from typing import Annotated, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.celery_client import app as celery_app
from src.core.database import get_db
from src.jobs.models import Artifact, Job
from src.jobs.schemas import ArtifactRead, JobCreateResponse, JobRead
from src.storage import generate_presigned_url

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/jobs", tags=["jobs"])


def _artifact_read(a: Artifact, include_url: bool = True) -> ArtifactRead:
    url = generate_presigned_url(a.storage_key) if include_url else None
    return ArtifactRead(
        id=a.id,
        job_id=a.job_id,
        shot_id=a.shot_id,
        type=a.type,
        storage_key=a.storage_key,
        mime_type=a.mime_type,
        url=url,
    )


def _job_read(job: Job, artifacts: list[Artifact], include_urls: bool = True) -> JobRead:
    return JobRead(
        id=job.id,
        type=job.type,
        status=job.status,
        celery_task_id=job.celery_task_id,
        shot_id=job.shot_id,
        payload=job.payload,
        result=job.result,
        artifacts=[_artifact_read(a, include_urls) for a in artifacts],
        created_at=job.created_at.isoformat(),
        updated_at=job.updated_at.isoformat(),
    )


async def _sync_job_result(db: AsyncSession, job: Job) -> None:
    """If Celery task finished, update job status/result and create artifact rows."""
    if not job.celery_task_id or job.status not in ("pending", "running"):
        return
    result = await asyncio.to_thread(
        lambda: celery_app.AsyncResult(job.celery_task_id),
    )
    async_result = result
    ready = await asyncio.to_thread(lambda: async_result.ready())
    if not ready:
        return
    try:
        task_result = await asyncio.to_thread(lambda: async_result.get(timeout=1))
    except Exception as e:
        logger.warning("Celery result get failed job_id=%s: %s", job.id, e)
        job.status = "failed"
        job.result = {"error": str(e)}
        await db.flush()
        return
    if isinstance(task_result, Exception):
        job.status = "failed"
        job.result = {"error": str(task_result)}
    else:
        job.status = "failed"
        job.result = {"result": task_result}
        if isinstance(task_result, dict):
            job.status = task_result.get("status") or "success"
            job.result = task_result
            artifacts_data = task_result.get("artifacts") or []
        else:
            artifacts_data = []
        existing = await db.execute(select(Artifact).where(Artifact.job_id == job.id))
        if existing.scalars().first() is None:
            for art in artifacts_data:
                if isinstance(art, dict) and art.get("storage_key"):
                    a = Artifact(
                        job_id=job.id,
                        shot_id=job.shot_id,
                        type=art.get("type", "unknown"),
                        storage_key=art["storage_key"],
                        mime_type=art.get("mime_type"),
                    )
                    db.add(a)
    await db.flush()


@router.get("/", response_model=list[JobRead])
async def list_jobs(
    db: Annotated[AsyncSession, Depends(get_db)],
    shot_id: Optional[int] = Query(None),
    type_filter: Optional[str] = Query(None, alias="type"),
    status_filter: Optional[str] = Query(None, alias="status"),
):
    """List jobs with optional filters."""
    q = select(Job).order_by(Job.created_at.desc())
    if shot_id is not None:
        q = q.where(Job.shot_id == shot_id)
    if type_filter:
        q = q.where(Job.type == type_filter)
    if status_filter:
        q = q.where(Job.status == status_filter)
    result = await db.execute(q)
    jobs = result.scalars().all()
    out = []
    for job in jobs:
        ar = await db.execute(select(Artifact).where(Artifact.job_id == job.id))
        artifacts = list(ar.scalars().all())
        out.append(_job_read(job, artifacts))
    return out


@router.get("/queue", response_model=list[JobRead])
async def queue(db: Annotated[AsyncSession, Depends(get_db)]):
    """Jobs that are pending or running."""
    q = select(Job).where(Job.status.in_(["pending", "running"])).order_by(Job.created_at.asc())
    result = await db.execute(q)
    jobs = result.scalars().all()
    out = []
    for job in jobs:
        ar = await db.execute(select(Artifact).where(Artifact.job_id == job.id))
        artifacts = list(ar.scalars().all())
        out.append(_job_read(job, artifacts))
    return out


@router.get("/{job_id}", response_model=JobRead)
async def get_job(
    job_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Job detail. Syncs Celery result into DB and creates artifacts if task finished."""
    result = await db.execute(select(Job).where(Job.id == job_id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    await _sync_job_result(db, job)
    await db.refresh(job)
    ar = await db.execute(select(Artifact).where(Artifact.job_id == job.id))
    artifacts = list(ar.scalars().all())
    return _job_read(job, artifacts)
