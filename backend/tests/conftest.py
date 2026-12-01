from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.loaders.csv_loader import Catalog, load_catalog
from app.main import create_app
from app.repository.output_store import OutputStore
from app.services.query_service import QueryService
from app.services.resolution_service import ResolutionService
from tests.helpers import PROJECT_ROOT, StepClock, write_source


@pytest.fixture
def output_dir(tmp_path: Path) -> Path:
    return tmp_path / "output"


@pytest.fixture
def small_source(tmp_path: Path) -> Path:
    return write_source(tmp_path / "source")


@pytest.fixture
def small_catalog(small_source: Path) -> Catalog:
    catalog, report = load_catalog(small_source)
    assert report.skipped == []
    return catalog


@pytest.fixture
def services(small_catalog: Catalog, output_dir: Path) -> tuple[ResolutionService, QueryService]:
    resolution = ResolutionService(small_catalog, OutputStore(output_dir), StepClock())
    return resolution, QueryService(resolution)


def make_client(source_dir: Path, output_dir: Path) -> TestClient:
    settings = Settings(source_dir=source_dir, output_dir=output_dir)
    return TestClient(create_app(settings, clock=StepClock()))


@pytest.fixture
def client(output_dir: Path) -> Iterator[TestClient]:
    """API over the real source CSVs (read in place) with a temporary output directory."""
    with make_client(PROJECT_ROOT, output_dir) as c:
        yield c


@pytest.fixture
def small_client(small_source: Path, output_dir: Path) -> Iterator[TestClient]:
    with make_client(small_source, output_dir) as c:
        yield c
