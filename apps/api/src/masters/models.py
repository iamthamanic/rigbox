"""
Master model: canonical asset (character, object, environment). Stored in DB.
"""
import enum
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from src.core.database import Base


class MasterType(str, enum.Enum):
    CHARACTER = "character"
    OBJECT = "object"
    ENVIRONMENT = "environment"


class MasterStatus(str, enum.Enum):
    DRAFT = "draft"
    APPROVED = "approved"


class Master(Base):
    __tablename__ = "masters"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)  # MasterType value
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default=MasterStatus.DRAFT.value, nullable=False)
    meta: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)  # tags, refs, workflow defaults
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
