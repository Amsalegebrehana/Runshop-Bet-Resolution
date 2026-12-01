from fastapi import APIRouter

from app.api.deps import Queries
from app.api.schemas import TraderOut, TraderPnlOut

router = APIRouter(prefix="/traders", tags=["traders"])


@router.get("", response_model=list[TraderOut])
def list_traders(queries: Queries) -> object:
    return sorted(queries.catalog.traders.values(), key=lambda t: t.name)


@router.get("/pnl", response_model=list[TraderPnlOut])
def all_trader_pnl(queries: Queries) -> object:
    return queries.all_trader_pnl()


@router.get("/{trader_id}/pnl", response_model=TraderPnlOut)
def trader_pnl(trader_id: str, queries: Queries) -> object:
    return queries.trader_pnl(trader_id)
