"""
Pagination params and response schema for list endpoints.
"""
from typing import Generic, List, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class PaginationParams(BaseModel):
    """Query params for paginated lists."""

    page: int = Field(1, ge=1, description="Page number")
    page_size: int = Field(20, ge=1, le=100, description="Items per page")

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


class PageMeta(BaseModel):
    total: int
    page: int
    page_size: int
    total_pages: int


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    meta: PageMeta


def page_meta(total: int, page: int, page_size: int) -> PageMeta:
    total_pages = max(1, (total + page_size - 1) // page_size)
    return PageMeta(total=total, page=page, page_size=page_size, total_pages=total_pages)
