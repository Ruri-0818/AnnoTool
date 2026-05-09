import os
import sys
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .database import Base, engine

# Ensure the backend directory is on the path for tests
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

DATA_DIR = Path(os.environ.get("ANNOTOOL_DATA_DIR", "/root/hermes_ws/AnnoTool/data"))
UPLOAD_DIR = DATA_DIR / "uploads"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables on startup
    Base.metadata.create_all(bind=engine)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(
    title="AnnoTool API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded files
if UPLOAD_DIR.exists():
    app.mount("/files", StaticFiles(directory=str(UPLOAD_DIR)), name="files")


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "version": "0.1.0",
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


# Import and include routers
from .routers import datasets, items, labels  # noqa: E402

app.include_router(datasets.router)
app.include_router(items.router)
app.include_router(labels.router)
