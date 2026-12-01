"""Every market x selection, with the boundaries that matter: 0-0, h=a, either side of .5,
NONE <-> Draw, cricket draw, PLACED vs Win/Place/Each Way, and missing input -> pending (None)."""

from decimal import Decimal

import pytest

from app.domain.enums import FirstToScore, MarketId, Outcome, RacePosition
from app.domain.models import Selection
from app.domain.results import IndividualResult, ParticipantResult
from app.domain.settlement import RULES, SettlementError, settle

W, L = Outcome.WON, Outcome.LOST


def sel(market: int, name: str, line: str | None = None, score=None) -> Selection:
    return Selection(
        selection_id="s",
        fixture_id=1,
        market_id=market,
        selection=name,
        raw_value=line or "",
        line=Decimal(line) if line else None,
        score=score,
        bottom_price=Decimal("2"),
    )


def pr(**kw) -> ParticipantResult:
    return ParticipantResult(**kw)


@pytest.mark.parametrize(
    ("h", "a", "expected"),
    [
        (2, 1, {"Home": W, "Draw": L, "Away": L}),
        (1, 2, {"Home": L, "Draw": L, "Away": W}),
        (1, 1, {"Home": L, "Draw": W, "Away": L}),
        (0, 0, {"Home": L, "Draw": W, "Away": L}),
        (250, 250, {"Home": L, "Draw": W, "Away": L}),  # cricket draw allowed
    ],
)
def test_match_odds(h, a, expected):
    for name, outcome in expected.items():
        assert settle(sel(MarketId.MATCH_ODDS, name), pr(home_score=h, away_score=a)) is outcome


def test_correct_score():
    s = sel(MarketId.CORRECT_SCORE, "Correct score", score=(4, 1))
    assert settle(s, pr(home_score=4, away_score=1)) is W
    assert settle(s, pr(home_score=1, away_score=4)) is L  # reversed is not a match
    assert settle(s, pr(home_score=4, away_score=2)) is L


@pytest.mark.parametrize(
    ("market", "field"),
    [
        (MarketId.TOTAL_CARDS, "total_cards"),
        (MarketId.TOTAL_CORNERS, "total_corners"),
        (MarketId.RUNS_20_INNS1, "runs_20_inns1"),
        (MarketId.RUNS_20_INNS2, "runs_20_inns2"),
    ],
)
@pytest.mark.parametrize(
    ("line", "total", "over", "under"),
    [("3.5", 3, L, W), ("3.5", 4, W, L), ("0.5", 0, L, W), ("0.5", 1, W, L)],
)
def test_line_markets_either_side_of_half(market, field, line, total, over, under):
    result = pr(**{field: total})
    assert settle(sel(market, "Over", line), result) is over
    assert settle(sel(market, "Under", line), result) is under


@pytest.mark.parametrize(("h", "a", "over"), [(2, 1, L), (2, 2, W), (0, 0, L)])
def test_total_goals_is_home_plus_away(h, a, over):
    result = pr(home_score=h, away_score=a)
    assert settle(sel(MarketId.TOTAL_GOALS, "Over", "3.5"), result) is over
    assert settle(sel(MarketId.TOTAL_GOALS, "Under", "3.5"), result) is (W if over is L else L)


@pytest.mark.parametrize(
    ("first", "expected"),
    [
        (FirstToScore.HOME, {"Home": W, "Away": L, "Draw": L}),
        (FirstToScore.AWAY, {"Home": L, "Away": W, "Draw": L}),
        (FirstToScore.NONE, {"Home": L, "Away": L, "Draw": W}),  # None settles "Draw"
    ],
)
def test_first_to_score(first, expected):
    for name, outcome in expected.items():
        assert settle(sel(MarketId.FIRST_TO_SCORE, name), pr(first_to_score=first)) is outcome


@pytest.mark.parametrize(
    ("position", "win", "place", "each_way"),
    [
        (RacePosition.WON, W, W, W),
        (RacePosition.PLACED, L, W, L),  # Each Way settles like Win (SPEC §7)
        (RacePosition.UNPLACED, L, L, L),
    ],
)
def test_racing(position, win, place, each_way):
    result = IndividualResult(position=position)
    assert settle(sel(MarketId.WIN, "Win"), result) is win
    assert settle(sel(MarketId.PLACE, "Place"), result) is place
    assert settle(sel(MarketId.EACH_WAY, "Each Way"), result) is each_way


@pytest.mark.parametrize(
    ("selection", "result"),
    [
        (sel(MarketId.MATCH_ODDS, "Home"), pr(total_cards=1)),
        (sel(MarketId.CORRECT_SCORE, "Correct score", score=(1, 0)), pr(total_cards=1)),
        (sel(MarketId.TOTAL_GOALS, "Over", "2.5"), pr(total_cards=1)),
        (sel(MarketId.TOTAL_CARDS, "Over", "2.5"), pr(home_score=1, away_score=0)),
        (sel(MarketId.TOTAL_CORNERS, "Over", "2.5"), pr(total_cards=1)),
        (sel(MarketId.FIRST_TO_SCORE, "Home"), pr(total_cards=1)),
        (sel(MarketId.RUNS_20_INNS1, "Over", "2.5"), pr(runs_20_inns2=1)),
        (sel(MarketId.RUNS_20_INNS2, "Over", "2.5"), pr(runs_20_inns1=1)),
    ],
)
def test_missing_input_leaves_bet_pending(selection, result):
    assert settle(selection, result) is None


def test_line_tie_raises_rather_than_settling_silently():
    with pytest.raises(SettlementError, match="equals line"):
        settle(sel(MarketId.TOTAL_CARDS, "Over", "3"), pr(total_cards=3))


def test_result_of_wrong_kind_raises():
    with pytest.raises(SettlementError, match="needs a individual result"):
        settle(sel(MarketId.WIN, "Win"), pr(total_cards=1))
    with pytest.raises(SettlementError, match="needs a participant result"):
        settle(sel(MarketId.MATCH_ODDS, "Home"), IndividualResult(position=RacePosition.WON))


def test_every_market_id_has_a_rule():
    assert set(RULES) == set(MarketId)
