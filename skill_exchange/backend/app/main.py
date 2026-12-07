import os

# Keep OpenBLAS/OMP single-threaded on small containers (e.g., Render Free 512 MB)
# so NumPy/scikit-learn do not preallocate hundreds of MB of thread buffers.
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")
os.environ.setdefault("NUMEXPR_NUM_THREADS", "1")

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.routers import (
    auth_router,
    users_router,
    profile_router,
    skills_router,
    exchanges_router,
    admin_router,
    recommendations_router,
    connections_router,
    learning_sessions_router,
)

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.AUTO_INIT_DB:
        try:
            init_db()
        except Exception as e:
            logger.error("Failed to initialize database: %s", e)
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    lifespan=lifespan,
)

cors_origin_regex = settings.CORS_ORIGIN_REGEX
if cors_origin_regex is None and not settings.is_production:
    cors_origin_regex = r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ROUTERS = [
    (auth_router, "/auth", ["auth"]),
    (profile_router, "/profile", ["profile"]),
    (users_router, "/users", ["users"]),
    (skills_router, "/skills", ["skills"]),
    (exchanges_router, "/exchanges", ["exchanges"]),
    (connections_router, "/connections", ["connections"]),
    (admin_router, "/admin", ["admin"]),
    (recommendations_router, "/recommendations", ["recommendations"]),
    (learning_sessions_router, "/learning-sessions", ["learning-sessions"]),
]

for router, path, tags in ROUTERS:
    app.include_router(router, prefix=f"/api{path}", tags=tags)
    app.include_router(router, prefix=f"{settings.API_V1_STR}{path}", tags=tags)


@app.get("/", tags=["system"])
def read_root():
    return {
        "message": "Welcome to Skill Exchange Platform API",
        "status": "online",
        "docs_url": "/docs",
    }


@app.get("/health", tags=["system"])
def health_check():
    return {"status": "healthy"}
