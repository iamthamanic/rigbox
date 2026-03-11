from pydantic import BaseModel


class ProjectCreate(BaseModel):
    name: str


class ProjectRead(BaseModel):
    id: int
    name: str
    created_at: str

    class Config:
        from_attributes = True


class SequenceCreate(BaseModel):
    name: str


class SequenceRead(BaseModel):
    id: int
    project_id: int
    name: str
    created_at: str

    class Config:
        from_attributes = True
