from typing import Optional

from pydantic import BaseModel


class MasterCreate(BaseModel):
    type: str  # character | object | environment
    name: str
    status: str = "draft"


class MasterRead(BaseModel):
    id: int
    type: str
    name: str
    status: str
    meta: Optional[dict] = None
    created_at: str

    class Config:
        from_attributes = True
