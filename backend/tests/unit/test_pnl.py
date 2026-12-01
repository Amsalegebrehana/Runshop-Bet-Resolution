from datetime import UTC, datetime
from decimal import Decimal

import pytest

from app.domain.enums import Outcome
from app.domain.pnl import PnlPoint, SettledBet, bet_pnl_pence, cumulative_series


@pytest.mark.parametrize(
    ("stake", "price", "outcome", "expected"),
    [
        (44800, "1.98", Outcome.WON, 43904),  # £448 at 1.98 wins £439.04
        (44800, "1.98", Outcome.LOST, -44800),
        (100, "2.005", Outcome.WON, 101),  # 100.5p rounds half-up
        (100, "2.004", Outcome.WON, 100),  # 100.4p rounds down
        (1, "1.5", Outcome.WON, 1),  # 0.5p rounds half-up to 1p
        (481, "2.5", Outcome.WON, 722),  # 721.5p -> 722p
    ],
)
def test_bet_pnl_pence(stake, price, outcome, expected):
    assert bet_pnl_pence(stake, Decimal(price), outcome) == expected


def t(hour: int) -> datetime:
    return datetime(2023, 5, 28, hour, tzinfo=UTC)


def test_cumulative_series_orders_by_bet_time_then_id_and_nets_mixed_results():
    bets = [
        SettledBet(bet_id=3, bet_time=t(12), pnl_pence=-500),
        SettledBet(bet_id=1, bet_time=t(10), pnl_pence=1000),
        SettledBet(bet_id=7, bet_time=t(11), pnl_pence=-2000),
        SettledBet(bet_id=2, bet_time=t(11), pnl_pence=300),
    ]
    assert cumulative_series(bets) == [
        PnlPoint(1, t(10), 1000, 1000),
        PnlPoint(2, t(11), 300, 1300),
        PnlPoint(7, t(11), -2000, -700),
        PnlPoint(3, t(12), -500, -1200),
    ]


def test_cumulative_series_empty():
    assert cumulative_series([]) == []
