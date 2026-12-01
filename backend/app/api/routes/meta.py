from fastapi import APIRouter

from app.api.deps import Queries, Report
from app.api.schemas import LoadReportOut, MarketOut

router = APIRouter(tags=["meta"])


@router.get("/markets", response_model=list[MarketOut])
def list_markets(queries: Queries) -> object:
    return sorted(queries.catalog.markets.values(), key=lambda m: m.market_id)


@router.get("/meta/load-report", response_model=LoadReportOut)
def load_report(report: Report) -> object:
    return report
