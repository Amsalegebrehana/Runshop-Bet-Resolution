"""Enumerations shared across the domain."""

from enum import IntEnum, StrEnum


class FixtureKind(StrEnum):
    PARTICIPANT = "participant"
    INDIVIDUAL = "individual"


class Sport(StrEnum):
    FOOTBALL = "football"
    CRICKET = "cricket"
    HORSE_RACING = "horse_racing"


class Outcome(StrEnum):
    WON = "WON"
    LOST = "LOST"


class BetStatus(StrEnum):
    PENDING = "PENDING"
    WON = "WON"
    LOST = "LOST"


class FixtureStatus(StrEnum):
    NO_BETS = "no_bets"
    PENDING = "pending"
    PARTIAL = "partial"
    RESOLVED = "resolved"


class RacePosition(StrEnum):
    WON = "WON"
    PLACED = "PLACED"
    UNPLACED = "UNPLACED"


class FirstToScore(StrEnum):
    HOME = "HOME"
    AWAY = "AWAY"
    NONE = "NONE"


class HistoryAction(StrEnum):
    RESOLVE = "RESOLVE"
    UPDATE = "UPDATE"
    CLEAR = "CLEAR"


class InputField(StrEnum):
    """An operator input. Order of declaration is the order shown in the form."""

    SCORE = "score"
    FIRST_TO_SCORE = "first_to_score"
    TOTAL_CARDS = "total_cards"
    TOTAL_CORNERS = "total_corners"
    RUNS_20_INNS1 = "runs_20_inns1"
    RUNS_20_INNS2 = "runs_20_inns2"
    POSITION = "position"


class MarketId(IntEnum):
    WIN = 1
    PLACE = 2
    EACH_WAY = 5
    MATCH_ODDS = 11
    CORRECT_SCORE = 12
    TOTAL_GOALS = 13
    TOTAL_CARDS = 14
    TOTAL_CORNERS = 15
    FIRST_TO_SCORE = 16
    RUNS_20_INNS1 = 25
    RUNS_20_INNS2 = 29


PARTICIPANT_SPORTS: dict[int, Sport] = {
    10001: Sport.FOOTBALL,
    10004: Sport.CRICKET,
}
