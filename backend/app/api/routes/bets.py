from fastapi import APIRouter

from app.api.deps import Queries
from app.api.schemas import BetOut
from app.domain.enums import BetStatus

router = APIRouter(prefix="/bets", tags=["bets"])


@router.get("", response_model=list[BetOut])
def list_bets(
    queries: Queries,
    trader_id: str | None = None,
    fixture_id: int | None = None,
    market_id: int | None = None,
    status: BetStatus | None = None,
) -> object:
    return queries.bets(
        trader_id=trader_id, fixture_id=fixture_id, market_id=market_id, status=status
    )
