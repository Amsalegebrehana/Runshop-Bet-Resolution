"""Read-side views: fixture summaries and details, bet rows, trader P&L, history."""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from app.domain.enums import BetStatus, FixtureKind, FixtureStatus, InputField, Outcome, Sport
from app.domain.models import Bet, Fixture
from app.domain.pnl import PnlPoint, SettledBet, cumulative_series
from app.domain.requirements import input_field_for, required_inputs
from app.repository.output_store import HistoryEntry, StoredResult
from app.services.errors import NotFound
from app.services.resolution_service import ResolutionService


@dataclass(frozen=True)
class FixtureSummary:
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


@dataclass(frozen=True)
class SelectionView:
    selection_id: str
    market_id: int
    market_name: str
    selection: str
    value: str | None
    bottom_price: Decimal
    input_field: InputField
    bet_count: int
    won_count: int
    lost_count: int
    pending_count: int


@dataclass(frozen=True)
class BetRow:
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
    price: Decimal
    bet_time: datetime
    status: BetStatus
    pnl_pence: int | None
    resolved_at: datetime | None


@dataclass(frozen=True)
class FixtureDetail:
    summary: FixtureSummary
    required_inputs: list[InputField]
    current_result: StoredResult | None
    selections: list[SelectionView]
    bets: list[BetRow]


@dataclass(frozen=True)
class TraderPnl:
    trader_id: str
    trader_name: str
    total_pnl_pence: int
    settled_count: int
    pending_count: int
    series: list[PnlPoint]


class QueryService:
    def __init__(self, resolution: ResolutionService) -> None:
        self.resolution = resolution
        self.catalog = resolution.catalog

    # ------------------------------------------------------------ fixtures

    def _fixture(self, fixture_id: int) -> Fixture:
        fixture = self.catalog.fixtures.get(fixture_id)
        if fixture is None:
            raise NotFound(f"fixture {fixture_id} not found")
        return fixture

    def _summary(self, fixture: Fixture) -> FixtureSummary:
        bets = self.catalog.bets_by_fixture.get(fixture.fixture_id, [])
        resolutions = self.resolution.resolutions
        settled = sum(1 for b in bets if b.bet_id in resolutions)
        if not bets:
            status = FixtureStatus.NO_BETS
        elif settled == 0:
            status = FixtureStatus.PENDING
        elif settled == len(bets):
            status = FixtureStatus.RESOLVED
        else:
            status = FixtureStatus.PARTIAL
        return FixtureSummary(
            fixture_id=fixture.fixture_id,
            kind=fixture.kind,
            sport=fixture.sport,
            sport_id=fixture.sport_id,
            display_name=fixture.display_name,
            start_time=fixture.start_time,
            bet_count=len(bets),
            settled_count=settled,
            status=status,
            has_result=fixture.fixture_id in self.resolution.results,
            home=getattr(fixture, "home", None),
            away=getattr(fixture, "away", None),
            event_name=getattr(fixture, "event_name", None),
            event_number=getattr(fixture, "event_number", None),
            runner=getattr(fixture, "runner", None),
        )

    def fixture_summaries(
        self,
        sport: Sport | None = None,
        status: FixtureStatus | None = None,
        q: str | None = None,
    ) -> list[FixtureSummary]:
        needle = (q or "").strip().lower()
        summaries = []
        for fixture in sorted(
            self.catalog.fixtures.values(), key=lambda f: (f.start_time, f.fixture_id)
        ):
            if sport is not None and fixture.sport is not sport:
                continue
            if needle and needle not in fixture.search_text:
                continue
            summary = self._summary(fixture)
            if status is not None and summary.status is not status:
                continue
            summaries.append(summary)
        return summaries

    def fixture_detail(self, fixture_id: int) -> FixtureDetail:
        fixture = self._fixture(fixture_id)
        selections = sorted(
            self.catalog.selections_by_fixture.get(fixture_id, []),
            key=lambda s: (s.market_id, s.selection, s.raw_value),
        )
        resolutions = self.resolution.resolutions
        views = []
        for sel in selections:
            sel_bets = self.catalog.bets_by_selection.get(sel.selection_id, [])
            outcomes = [resolutions[b.bet_id].outcome for b in sel_bets if b.bet_id in resolutions]
            views.append(
                SelectionView(
                    selection_id=sel.selection_id,
                    market_id=sel.market_id,
                    market_name=self.catalog.markets[sel.market_id].name,
                    selection=sel.selection,
                    value=sel.raw_value or None,
                    bottom_price=sel.bottom_price,
                    input_field=input_field_for(sel.market_id),
                    bet_count=len(sel_bets),
                    won_count=outcomes.count(Outcome.WON),
                    lost_count=outcomes.count(Outcome.LOST),
                    pending_count=len(sel_bets) - len(outcomes),
                )
            )
        return FixtureDetail(
            summary=self._summary(fixture),
            required_inputs=required_inputs(selections),
            current_result=self.resolution.results.get(fixture_id),
            selections=views,
            bets=[self._bet_row(b) for b in self.catalog.bets_by_fixture.get(fixture_id, [])],
        )

    def history(self, fixture_id: int) -> list[HistoryEntry]:
        self._fixture(fixture_id)
        return [h for h in self.resolution.history if h.fixture_id == fixture_id]

    # ------------------------------------------------------------ bets

    def _bet_row(self, bet: Bet) -> BetRow:
        sel = self.catalog.selections[bet.selection_id]
        res = self.resolution.resolutions.get(bet.bet_id)
        return BetRow(
            bet_id=bet.bet_id,
            trader_id=bet.trader_id,
            trader_name=self.catalog.traders[bet.trader_id].name,
            fixture_id=bet.fixture_id,
            fixture_name=self.catalog.fixtures[bet.fixture_id].display_name,
            market_id=bet.market_id,
            market_name=self.catalog.markets[bet.market_id].name,
            selection_id=bet.selection_id,
            selection=sel.selection,
            value=sel.raw_value or None,
            stake_pence=bet.stake_pence,
            price=bet.price,
            bet_time=bet.bet_time,
            status=BetStatus.PENDING if res is None else BetStatus(res.outcome),
            pnl_pence=None if res is None else res.pnl_pence,
            resolved_at=None if res is None else res.resolved_at,
        )

    def bets(
        self,
        trader_id: str | None = None,
        fixture_id: int | None = None,
        market_id: int | None = None,
        status: BetStatus | None = None,
    ) -> list[BetRow]:
        rows = []
        for bet in sorted(self.catalog.bets.values(), key=lambda b: b.bet_id):
            if trader_id is not None and bet.trader_id != trader_id:
                continue
            if fixture_id is not None and bet.fixture_id != fixture_id:
                continue
            if market_id is not None and bet.market_id != market_id:
                continue
            row = self._bet_row(bet)
            if status is not None and row.status is not status:
                continue
            rows.append(row)
        return rows

    # ------------------------------------------------------------ traders

    def _trader_pnl(self, trader_id: str) -> TraderPnl:
        trader = self.catalog.traders[trader_id]
        resolutions = self.resolution.resolutions
        bets = self.catalog.bets_by_trader.get(trader_id, [])
        settled = [
            SettledBet(b.bet_id, b.bet_time, resolutions[b.bet_id].pnl_pence)
            for b in bets
            if b.bet_id in resolutions
        ]
        series = cumulative_series(settled)
        return TraderPnl(
            trader_id=trader_id,
            trader_name=trader.name,
            total_pnl_pence=sum(s.pnl_pence for s in settled),
            settled_count=len(settled),
            pending_count=len(bets) - len(settled),
            series=series,
        )

    def trader_pnl(self, trader_id: str) -> TraderPnl:
        if trader_id not in self.catalog.traders:
            raise NotFound(f"trader {trader_id} not found")
        return self._trader_pnl(trader_id)

    def all_trader_pnl(self) -> list[TraderPnl]:
        traders = sorted(self.catalog.traders.values(), key=lambda t: t.name)
        return [self._trader_pnl(t.trader_id) for t in traders]
