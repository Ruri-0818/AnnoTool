import os
import tempfile

import pytest
from fastapi.testclient import TestClient

# Override database path to use a temp file before importing app
_tmpdir = tempfile.mkdtemp()
os.environ["ANNOTOOL_DATA_DIR"] = _tmpdir
os.environ["ANNOTOOL_DATABASE_URL"] = f"sqlite:///{_tmpdir}/test.db"

from app.database import Base, SessionLocal, engine, get_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def setup_db():
    """Create tables before each test, drop after."""
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    """Test client with overridden DB dependency."""
    def override_get_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def db_session():
    """Direct database session for setup."""
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
