"""Bet P&L and cumulative per-trader series. Money is integer pence."""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

from app.domain.enums import Outcome


def bet_pnl_pence(stake_pence: int, price: Decimal, outcome: Outcome) -> int:
    """Back bet: won -> stake x (price - 1), rounded half-up to the penny; lost -> -stake."""
    if outcome is Outcome.LOST:
        return -stake_pence
    return int((stake_pence * (price - 1)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


@dataclass(frozen=True)
class SettledBet:
    bet_id: int
    bet_time: datetime
    pnl_pence: int


@dataclass(frozen=True)
class PnlPoint:
    bet_id: int
    bet_time: datetime
    pnl_pence: int
    cumulative_pnl_pence: int


def cumulative_series(bets: Iterable[SettledBet]) -> list[PnlPoint]:
    """Running sum of P&L, ordered by (bet_time, bet_id)."""
    points: list[PnlPoint] = []
    running = 0
    for bet in sorted(bets, key=lambda b: (b.bet_time, b.bet_id)):
        running += bet.pnl_pence
        points.append(PnlPoint(bet.bet_id, bet.bet_time, bet.pnl_pence, running))
    return points
