from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import logging

from routers import search, hospitals, dashboard
from config import settings
from database import init_db, SessionLocal, Hospital

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("medmap")


def _auto_seed():
    """Seed the database on first startup if it's empty."""
    db = SessionLocal()
    try:
        count = db.query(Hospital).count()
    finally:
        db.close()

    if count == 0:
        logger.info("Database empty — running auto-seed from VF dataset…")
        try:
            import importlib.util as _ilu, os as _os
            _path = _os.path.join(_os.path.dirname(__file__), "tools", "seed_db.py")
            _spec = _ilu.spec_from_file_location("seed_db", _path)
            _mod = _ilu.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            _mod.seed()
        except Exception as e:
            logger.warning(f"Auto-seed failed (non-fatal): {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    _auto_seed()
    logger.info("MedMap backend starting up…")
    yield
    logger.info("MedMap backend shutting down.")


app = FastAPI(
    title="MedMap API",
    description="Agentic Healthcare Intelligence System for Indian Healthcare",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(search.router, prefix="/api/search", tags=["Search"])
app.include_router(hospitals.router, prefix="/api/hospitals", tags=["Hospitals"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["Dashboard"])


@app.get("/health")
async def health():
    return {"status": "ok", "service": "medmap-api"}


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})
