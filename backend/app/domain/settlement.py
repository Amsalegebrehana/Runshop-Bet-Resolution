"""Pure settlement rules: (selection, result) -> WON | LOST | None (input missing)."""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Literal

from app.domain.enums import (
    FirstToScore,
    FixtureKind,
    InputField,
    MarketId,
    Outcome,
    RacePosition,
)
from app.domain.models import Selection
from app.domain.results import IndividualResult, ParticipantResult


class SettlementError(Exception):
    """Raised when a bet cannot be settled from a complete result (e.g. a line tie)."""


def _outcome(won: bool) -> Outcome:
    return Outcome.WON if won else Outcome.LOST


def _over_under(total: int | None, selection: Selection) -> Outcome | None:
    if total is None:
        return None
    assert selection.line is not None
    if total == selection.line:
        raise SettlementError(
            f"total {total} equals line {selection.line} on selection {selection.selection_id}"
        )
    over = total > selection.line
    return _outcome(over if selection.selection == "Over" else not over)


def match_odds(selection: Selection, result: ParticipantResult) -> Outcome | None:
    if result.home_score is None or result.away_score is None:
        return None
    h, a = result.home_score, result.away_score
    actual = "Home" if h > a else "Away" if a > h else "Draw"
    return _outcome(selection.selection == actual)


def correct_score(selection: Selection, result: ParticipantResult) -> Outcome | None:
    if result.home_score is None or result.away_score is None:
        return None
    return _outcome((result.home_score, result.away_score) == selection.score)


def total_goals(selection: Selection, result: ParticipantResult) -> Outcome | None:
    return _over_under(result.total_goals, selection)


def total_cards(selection: Selection, result: ParticipantResult) -> Outcome | None:
    return _over_under(result.total_cards, selection)


def total_corners(selection: Selection, result: ParticipantResult) -> Outcome | None:
    return _over_under(result.total_corners, selection)


def runs_20_inns1(selection: Selection, result: ParticipantResult) -> Outcome | None:
    return _over_under(result.runs_20_inns1, selection)


def runs_20_inns2(selection: Selection, result: ParticipantResult) -> Outcome | None:
    return _over_under(result.runs_20_inns2, selection)


_FIRST_TO_SCORE_SELECTION = {
    FirstToScore.HOME: "Home",
    FirstToScore.AWAY: "Away",
    FirstToScore.NONE: "Draw",
}


def first_to_score(selection: Selection, result: ParticipantResult) -> Outcome | None:
    if result.first_to_score is None:
        return None
    return _outcome(selection.selection == _FIRST_TO_SCORE_SELECTION[result.first_to_score])


def race_win(selection: Selection, result: IndividualResult) -> Outcome:
    """Win and Each Way: won only by 1st place (see SPEC §7 for the Each Way assumption)."""
    return _outcome(result.position is RacePosition.WON)


def race_place(selection: Selection, result: IndividualResult) -> Outcome:
    return _outcome(result.position in (RacePosition.WON, RacePosition.PLACED))


ValueKind = Literal["none", "line", "score"]


@dataclass(frozen=True)
class MarketRule:
    kind: FixtureKind
    input_field: InputField
    selections: frozenset[str]
    value_kind: ValueKind
    settle: Callable[[Selection, Any], Outcome | None]


_HDA = frozenset({"Home", "Draw", "Away"})
_OU = frozenset({"Over", "Under"})
_P, _I = FixtureKind.PARTICIPANT, FixtureKind.INDIVIDUAL

RULES: dict[int, MarketRule] = {
    MarketId.MATCH_ODDS: MarketRule(_P, InputField.SCORE, _HDA, "none", match_odds),
    MarketId.CORRECT_SCORE: MarketRule(
        _P, InputField.SCORE, frozenset({"Correct score"}), "score", correct_score
    ),
    MarketId.TOTAL_GOALS: MarketRule(_P, InputField.SCORE, _OU, "line", total_goals),
    MarketId.TOTAL_CARDS: MarketRule(_P, InputField.TOTAL_CARDS, _OU, "line", total_cards),
    MarketId.TOTAL_CORNERS: MarketRule(_P, InputField.TOTAL_CORNERS, _OU, "line", total_corners),
    MarketId.FIRST_TO_SCORE: MarketRule(
        _P, InputField.FIRST_TO_SCORE, _HDA, "none", first_to_score
    ),
    MarketId.RUNS_20_INNS1: MarketRule(_P, InputField.RUNS_20_INNS1, _OU, "line", runs_20_inns1),
    MarketId.RUNS_20_INNS2: MarketRule(_P, InputField.RUNS_20_INNS2, _OU, "line", runs_20_inns2),
    MarketId.WIN: MarketRule(_I, InputField.POSITION, frozenset({"Win"}), "none", race_win),
    MarketId.PLACE: MarketRule(_I, InputField.POSITION, frozenset({"Place"}), "none", race_place),
    MarketId.EACH_WAY: MarketRule(
        _I, InputField.POSITION, frozenset({"Each Way"}), "none", race_win
    ),
}


def settle(selection: Selection, result: ParticipantResult | IndividualResult) -> Outcome | None:
    """Settle one selection. Returns None when the input its market needs is not known yet."""
    rule = RULES[selection.market_id]
    expected = ParticipantResult if rule.kind is FixtureKind.PARTICIPANT else IndividualResult
    if not isinstance(result, expected):
        raise SettlementError(
            f"market {selection.market_id} needs a {rule.kind} result, got {result.kind}"
        )
    return rule.settle(selection, result)
