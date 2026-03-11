"""
Rigbox API entrypoint. No auth; mounts uploads and domain routers.
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from src.config import settings
from src.core.database import engine
from src.uploads.router import router as upload_router
from src.projects.router import router as projects_router
from src.masters.router import router as masters_router
from src.shots.router import router as shots_router
from src.jobs.router import router as jobs_router
from src.engine.router import router as engine_router

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure DB exists / run migrations externally
    yield
    # Shutdown
    await engine.dispose()


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    openapi_url=f"{settings.api_prefix}/openapi.json",
    docs_url=f"{settings.api_prefix}/docs",
    redoc_url=f"{settings.api_prefix}/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload_router, prefix=settings.api_prefix)
app.include_router(projects_router, prefix=settings.api_prefix)
app.include_router(masters_router, prefix=settings.api_prefix)
app.include_router(shots_router, prefix=settings.api_prefix)
app.include_router(jobs_router, prefix=settings.api_prefix)
app.include_router(engine_router, prefix=settings.api_prefix)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Return 503 with message for unexpected errors (e.g. DB). Let HTTPException pass through."""
    if isinstance(exc, HTTPException):
        raise exc
    logger.exception("Unhandled exception: %s", exc)
    return JSONResponse(
        status_code=503,
        content={
            "detail": "Service temporarily unavailable. If you just started the API, run: cd apps/api && alembic upgrade head. Then ensure PostgreSQL is running.",
            "error": str(exc),
        },
    )


@app.get("/")
async def root():
    return {"app": settings.app_name, "docs": f"{settings.api_prefix}/docs"}


@app.get("/health")
async def health():
    return {"status": "ok"}
