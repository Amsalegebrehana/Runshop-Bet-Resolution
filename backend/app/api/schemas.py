"""Wire types. Money is integer pence; prices are JSON strings (no float drift)."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, PlainSerializer, StringConstraints

from app.domain.enums import (
    BetStatus,
    FixtureKind,
    FixtureStatus,
    HistoryAction,
    InputField,
    Sport,
)
from app.domain.results import FixtureResultInput

Price = Annotated[Decimal, PlainSerializer(str, return_type=str)]
OperatorName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class _Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ResolveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    operator_name: OperatorName
    result: FixtureResultInput


class ClearRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    operator_name: OperatorName


class FixtureSummaryOut(_Out):
    fixture_id: int
    kind: FixtureKind
    sport: Sport
    sport_id: int
    display_name: str
    start_time: datetime
    bet_count: int
    settled_count: int
    status: FixtureStatus
    has_result: bool
    home: str | None
    away: str | None
    event_name: str | None
    event_number: int | None
    runner: str | None


class CurrentResultOut(_Out):
    inputs: dict[str, Any]
    operator_name: str
    updated_at: datetime


class SelectionOut(_Out):
    selection_id: str
    market_id: int
    market_name: str
    selection: str
    value: str | None
    bottom_price: Price
    input_field: InputField
    bet_count: int
    won_count: int
    lost_count: int
    pending_count: int


class BetOut(_Out):
    bet_id: int
    trader_id: str
    trader_name: str
    fixture_id: int
    fixture_name: str
    market_id: int
    market_name: str
    selection_id: str
    selection: str
    value: str | None
    stake_pence: int
    price: Price
    bet_time: datetime
    status: BetStatus
    pnl_pence: int | None
    resolved_at: datetime | None


class FixtureDetailOut(_Out):
    summary: FixtureSummaryOut
    required_inputs: list[InputField]
    current_result: CurrentResultOut | None
    selections: list[SelectionOut]
    bets: list[BetOut]


class HistoryEntryOut(_Out):
    id: int
    fixture_id: int
    action: HistoryAction
    old_inputs: dict[str, Any] | None
    new_inputs: dict[str, Any] | None
    operator_name: str
    changed_at: datetime


class TraderOut(_Out):
    trader_id: str
    name: str


class MarketOut(_Out):
    market_id: int
    name: str


class PnlPointOut(_Out):
    bet_id: int
    bet_time: datetime
    pnl_pence: int
    cumulative_pnl_pence: int


class TraderPnlOut(_Out):
    trader_id: str
    trader_name: str
    total_pnl_pence: int
    settled_count: int
    pending_count: int
    series: list[PnlPointOut]


class SkippedRowOut(_Out):
    file: str
    row_number: int
    reason: str


class LoadReportOut(_Out):
    loaded: dict[str, int]
    skipped: list[SkippedRowOut]
    warnings: list[str]
