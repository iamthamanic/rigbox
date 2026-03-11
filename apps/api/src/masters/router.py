"""
Master CRUD. Stored in local DB.
"""
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.masters.models import Master, MasterStatus, MasterType
from src.masters.schemas import MasterCreate, MasterRead

router = APIRouter(prefix="/masters", tags=["masters"])


def _master_read(m: Master) -> MasterRead:
    return MasterRead(
        id=m.id,
        type=m.type,
        name=m.name,
        status=m.status,
        meta=m.meta,
        created_at=m.created_at.isoformat(),
    )


@router.get("/", response_model=list[MasterRead])
async def list_masters(
    db: Annotated[AsyncSession, Depends(get_db)],
    type_filter: Optional[str] = None,
):
    q = select(Master).order_by(Master.created_at.desc())
    if type_filter and type_filter in (e.value for e in MasterType):
        q = q.where(Master.type == type_filter)
    result = await db.execute(q)
    masters = result.scalars().all()
    return [_master_read(m) for m in masters]


@router.post("/", response_model=MasterRead)
async def create_master(
    body: MasterCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    if body.type not in (e.value for e in MasterType):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"type must be one of: {[e.value for e in MasterType]}",
        )
    status_val = body.status if body.status in (e.value for e in MasterStatus) else MasterStatus.DRAFT.value
    master = Master(type=body.type, name=body.name, status=status_val)
    db.add(master)
    await db.flush()
    await db.refresh(master)
    return _master_read(master)


@router.get("/{master_id}", response_model=MasterRead)
async def get_master(
    master_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Master).where(Master.id == master_id))
    master = result.scalar_one_or_none()
    if not master:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Master not found")
    return _master_read(master)


@router.delete("/{master_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_master(
    master_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Master).where(Master.id == master_id))
    master = result.scalar_one_or_none()
    if not master:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Master not found")
    await db.delete(master)
