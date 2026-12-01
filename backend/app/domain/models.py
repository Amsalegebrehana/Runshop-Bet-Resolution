"""Typed, immutable models for the read-only source data."""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict

from app.domain.enums import FixtureKind, Sport


class _Frozen(BaseModel):
    model_config = ConfigDict(frozen=True)


class Trader(_Frozen):
    trader_id: str
    name: str


class Market(_Frozen):
    market_id: int
    name: str


class ParticipantFixture(_Frozen):
    fixture_id: int
    sport_id: int
    sport: Sport
    start_time: datetime
    home: str
    away: str

    @property
    def kind(self) -> FixtureKind:
        return FixtureKind.PARTICIPANT

    @property
    def display_name(self) -> str:
        return f"{self.home} v {self.away}"

    @property
    def search_text(self) -> str:
        return self.display_name.lower()


class IndividualFixture(_Frozen):
    fixture_id: int
    sport_id: int
    sport: Sport
    start_time: datetime
    event_name: str
    event_number: int
    runner: str

    @property
    def kind(self) -> FixtureKind:
        return FixtureKind.INDIVIDUAL

    @property
    def display_name(self) -> str:
        return f"{self.event_name} R{self.event_number} – {self.runner}"

    @property
    def search_text(self) -> str:
        return self.display_name.lower()


Fixture = ParticipantFixture | IndividualFixture


class Selection(_Frozen):
    selection_id: str
    fixture_id: int
    market_id: int
    selection: str
    raw_value: str
    line: Decimal | None = None
    score: tuple[int, int] | None = None
    bottom_price: Decimal


class Bet(_Frozen):
    bet_id: int
    selection_id: str
    fixture_id: int
    market_id: int
    trader_id: str
    bet_time: datetime
    stake_pence: int
    price: Decimal
