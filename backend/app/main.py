"""EVENTSHIELD FastAPI application entry point."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import __version__
from .config import settings
from .database import Base, SessionLocal, engine
from .routers import analytics, auth, events, resources, simulations
from .seed import seed_if_enabled

logger = logging.getLogger("eventshield")


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    if settings.seed_demo:
        db = SessionLocal()
        try:
            seed_if_enabled(db)
        finally:
            db.close()
    if settings.is_default_secret:
        logger.warning("EVENTSHIELD_SECRET_KEY is using the development default. Set a random secret in production.")
    yield


app = FastAPI(
    title="EVENTSHIELD API",
    version=__version__,
    description=(
        "Intelligent Event Resilience and Failure Simulation Platform. "
        "Models event resources and activities as a dependency graph, simulates cascading failures, "
        "predicts resource gaps, reschedules activities and proposes recovery plans. "
        "All demo data is fictional and all results are planning aids, not certified safety predictions."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/api/health", tags=["system"])
def health() -> dict:
    return {
        "status": "ok",
        "service": "eventshield-api",
        "version": __version__,
        "demo_seeded": settings.seed_demo,
        "engine": "deterministic",
    }


app.include_router(auth.router)
app.include_router(events.router)
app.include_router(resources.router)
app.include_router(simulations.router)
app.include_router(analytics.router)
