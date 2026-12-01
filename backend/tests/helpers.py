"""Builders for small hand-made source CSV sets, used by loader and service tests."""

from datetime import UTC, datetime, timedelta
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]

T1, T2 = "t-alice", "t-bob"

# Base rows (without the leading index column for indexed files; it is added on write).
BASE: dict[str, tuple[str, list[str]]] = {
    "traders.csv": (",trader_id,trader_name", [f"{T1},Alice", f"{T2},Bob"]),
    "markets.csv": (
        ",market_name,market_id",
        [
            "Match Odds,11",
            "Correct score,12",
            "Total goals,13",
            "Total cards,14",
            "Total corners,15",
            "First team to score,16",
            "Total runs 6th over first innings,22",
            "Total runs 20th over first innings,25",
            "Total runs 20th over second innings,29",
            "Win,1",
            "Place,2",
            "Each Way,5",
        ],
    ),
    "individual_fixtures.csv": (
        "fixture_id,event_name,event_number,event_start_time,runner,sport_id",
        [
            "100,Ascot,1,2023-05-28T13:00:00Z,Runner A,12",
            "101,Ascot,2,2023-05-28T14:00:00Z,Runner B,12",
            "102,Nantes,4,2023-05-28T15:00:00Z,Runner C,12",
            "103,Nantes,5,2023-05-28T16:00:00Z,Runner D,12",
        ],
    ),
    "participant_fixtures.csv": (
        "fixture_id,participant_1,participant_2,sport_id,event_start_time",
        [
            "200,Fulham,Spurs,10001,2023-05-28T12:00:00Z",
            "201,Yorkshire,Surrey,10004,2023-05-26 12:00:00+00:00",
        ],
    ),
    "model_selections.csv": (
        ",selection_id,fixture_id,market_id,selection,value,bottom_price",
        [
            "s-win,100,1,Win,,2.0",
            "s-place,101,2,Place,,1.5",
            "s-ew,102,5,Each Way,,3.0",
            "s-home,200,11,Home,,2.0",
            "s-cs,200,12,Correct score,2-1,8.0",
            "s-goals,200,13,Over,2.5,1.9",
            "s-cards,200,14,Under,3,1.9",
            "s-corners,200,15,Over,8.5,1.9",
            "s-fts,200,16,Draw,,9.0",
            "s-draw,201,11,Draw,,5.0",
            "s-r1,201,25,Over,80.5,1.9",
            "s-r2,201,29,Under,90.5,1.9",
        ],
    ),
    "bets_placed.csv": (
        ",selection_id,fixture_id,market_id,selection,value,bet_time,stake_size,price,trader_id",
        [
            f"s-win,100,1,Win,,2023-05-27 10:00:00+00:00,10.0,3.0,{T1}",
            f"s-place,101,2,Place,,2023-05-27 11:00:00+00:00,10.0,1.5,{T1}",
            f"s-ew,102,5,Each Way,,2023-05-27 12:00:00+00:00,4.805,2.5,{T2}",
            f"s-home,200,11,Home,,2023-05-27 09:00:00+00:00,20.0,2.0,{T2}",
            f"s-cs,200,12,Correct score,2-1,2023-05-27 09:30:00+00:00,5.0,8.0,{T1}",
            f"s-goals,200,13,Over,2.5,2023-05-27 09:45:00+00:00,5.0,1.9,{T1}",
            f"s-cards,200,14,Under,3,2023-05-27 09:50:00+00:00,5.0,1.9,{T1}",
            f"s-corners,200,15,Over,8.5,2023-05-27 09:55:00+00:00,5.0,1.9,{T1}",
            f"s-fts,200,16,Draw,,2023-05-27 09:56:00+00:00,5.0,9.0,{T1}",
            f"s-draw,201,11,Draw,,2023-05-25 09:00:00+00:00,5.0,5.0,{T2}",
            f"s-r1,201,25,Over,80.5,2023-05-25 09:10:00+00:00,5.0,1.9,{T2}",
            f"s-r2,201,29,Under,90.5,2023-05-25 09:20:00+00:00,5.0,1.9,{T2}",
        ],
    ),
}

INDEXED = {"traders.csv", "markets.csv", "model_selections.csv", "bets_placed.csv"}


def write_source(directory: Path, extra: dict[str, list[str]] | None = None) -> Path:
    """Write the base dataset plus `extra` rows (written verbatim, index column included)."""
    directory.mkdir(parents=True, exist_ok=True)
    extra = extra or {}
    for name, (header, rows) in BASE.items():
        lines = [header]
        if name in INDEXED:
            lines += [f"{i},{row}" for i, row in enumerate(rows)]
        else:
            lines += rows
        lines += extra.get(name, [])
        (directory / name).write_text("\n".join(lines) + "\n", encoding="utf-8")
    return directory


class StepClock:
    """Deterministic clock: each call returns one minute later than the last."""

    def __init__(self, start: datetime = datetime(2026, 1, 1, tzinfo=UTC)) -> None:
        self.current = start

    def __call__(self) -> datetime:
        self.current += timedelta(minutes=1)
        return self.current
