"""
FastAPI application entry point.

On startup: creates the DynamoDB table if it does not exist (idempotent).
Everything else is unchanged from the SQLAlchemy version.
"""

import time
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.config.settings import settings
from app.core.logging import configure_logging, get_logger
from app.db.dynamodb import create_table

from app.api.routes import auth, chat, events, graph, sessions, timeline
from app.api.routes import llm, analysis
from app.mcp import server as mcp_server

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    logger.info(f"Starting {settings.app_name} — env={settings.environment}")
    await create_table()   # no-op if table already exists
    yield
    logger.info(f"Shutting down {settings.app_name}")


app = FastAPI(
    title=settings.app_name,
    description="Interactive visual debugger for AI conversations.",
    version="0.1.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    started = time.monotonic()
    response = await call_next(request)
    elapsed = (time.monotonic() - started) * 1000
    logger.info(
        f"{request.method} {request.url.path} → {response.status_code} "
        f"({elapsed:.0f}ms)"
    )
    return response


@app.get("/", tags=["root"], summary="API root")
async def root() -> dict:
    return {
        "app": "Synapse API",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["health"], summary="Liveness probe")
async def health_check() -> dict:
    """Returns 200 when the app is running."""
    return {
        "status": "ok",
        "app": settings.app_name,
        "environment": settings.environment,
    }


_prefix = settings.api_prefix

app.include_router(auth.router,     prefix=f"{_prefix}/auth",     tags=["auth"])
app.include_router(sessions.router, prefix=f"{_prefix}/sessions", tags=["sessions"])
app.include_router(chat.router,     prefix=f"{_prefix}/chat",     tags=["chat"])
app.include_router(timeline.router, prefix=f"{_prefix}/timeline", tags=["timeline"])
app.include_router(graph.router,    prefix=f"{_prefix}/graph",    tags=["graph"])
app.include_router(events.router,   prefix=f"{_prefix}/events",   tags=["events"])
app.include_router(llm.router,      prefix=f"{_prefix}/llm",      tags=["llm"])
app.include_router(analysis.router,        prefix=f"{_prefix}/analysis", tags=["analysis"])
app.include_router(mcp_server.router,     prefix="/mcp",               tags=["mcp"])


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
