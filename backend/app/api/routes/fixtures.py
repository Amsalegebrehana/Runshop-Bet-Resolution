from fastapi import APIRouter

from app.api.deps import Queries, Resolution
from app.api.schemas import (
    ClearRequest,
    FixtureDetailOut,
    FixtureSummaryOut,
    HistoryEntryOut,
    ResolveRequest,
)
from app.domain.enums import FixtureStatus, Sport

router = APIRouter(prefix="/fixtures", tags=["fixtures"])


@router.get("", response_model=list[FixtureSummaryOut])
def list_fixtures(
    queries: Queries,
    sport: Sport | None = None,
    status: FixtureStatus | None = None,
    q: str | None = None,
) -> object:
    return queries.fixture_summaries(sport=sport, status=status, q=q)


@router.get("/{fixture_id}", response_model=FixtureDetailOut)
def get_fixture(fixture_id: int, queries: Queries) -> object:
    return queries.fixture_detail(fixture_id)


@router.put("/{fixture_id}/result", response_model=FixtureDetailOut)
def put_result(
    fixture_id: int, body: ResolveRequest, resolution: Resolution, queries: Queries
) -> object:
    resolution.resolve(fixture_id, body.result, body.operator_name)
    return queries.fixture_detail(fixture_id)


@router.delete("/{fixture_id}/result", response_model=FixtureDetailOut)
def delete_result(
    fixture_id: int, body: ClearRequest, resolution: Resolution, queries: Queries
) -> object:
    resolution.clear(fixture_id, body.operator_name)
    return queries.fixture_detail(fixture_id)


@router.get("/{fixture_id}/history", response_model=list[HistoryEntryOut])
def get_history(fixture_id: int, queries: Queries) -> object:
    return queries.history(fixture_id)
