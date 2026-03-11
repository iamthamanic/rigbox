"""
Projects and sequences CRUD. Stored in local DB.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.projects.models import Project, Sequence
from src.projects.schemas import ProjectCreate, ProjectRead, SequenceCreate, SequenceRead

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("/", response_model=list[ProjectRead])
async def list_projects(db: Annotated[AsyncSession, Depends(get_db)]):
    try:
        result = await db.execute(select(Project).order_by(Project.created_at.desc()))
        projects = result.scalars().all()
        return [
            ProjectRead(id=p.id, name=p.name, created_at=p.created_at.isoformat())
            for p in projects
        ]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable. Run: cd apps/api && alembic upgrade head. Error: {e!s}",
        ) from e


@router.post("/", response_model=ProjectRead)
async def create_project(
    body: ProjectCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    project = Project(name=body.name)
    db.add(project)
    await db.flush()
    await db.refresh(project)
    return ProjectRead(id=project.id, name=project.name, created_at=project.created_at.isoformat())


@router.get("/{project_id}", response_model=ProjectRead)
async def get_project(
    project_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return ProjectRead(id=project.id, name=project.name, created_at=project.created_at.isoformat())


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    await db.delete(project)


@router.get("/{project_id}/sequences", response_model=list[SequenceRead])
async def list_sequences(
    project_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(
        select(Sequence).where(Sequence.project_id == project_id).order_by(Sequence.created_at.desc())
    )
    sequences = result.scalars().all()
    return [
        SequenceRead(id=s.id, project_id=s.project_id, name=s.name, created_at=s.created_at.isoformat())
        for s in sequences
    ]


@router.post("/{project_id}/sequences", response_model=SequenceRead)
async def create_sequence(
    project_id: int,
    body: SequenceCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Project).where(Project.id == project_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    seq = Sequence(project_id=project_id, name=body.name)
    db.add(seq)
    await db.flush()
    await db.refresh(seq)
    return SequenceRead(id=seq.id, project_id=seq.project_id, name=seq.name, created_at=seq.created_at.isoformat())


@router.delete("/{project_id}/sequences/{sequence_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_sequence(
    project_id: int,
    sequence_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(
        select(Sequence).where(
            Sequence.id == sequence_id,
            Sequence.project_id == project_id,
        )
    )
    seq = result.scalar_one_or_none()
    if not seq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sequence not found")
    await db.delete(seq)
