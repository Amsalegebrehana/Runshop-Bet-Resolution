"""Loader: real data loads clean; every bad-row case is skipped and reported, never fatal."""

from datetime import UTC, datetime
from decimal import Decimal

import pytest

from app.domain.enums import FixtureKind, Sport
from app.loaders.csv_loader import load_catalog, parse_datetime, parse_score, stake_to_pence
from tests.helpers import PROJECT_ROOT, T1, write_source


def test_real_source_data_loads_with_nothing_skipped():
    catalog, report = load_catalog(PROJECT_ROOT)
    assert report.loaded == {
        "traders": 8,
        "markets": 17,
        "individual_fixtures": 18,
        "participant_fixtures": 15,
        "model_selections": 67,
        "bets_placed": 800,
    }
    assert report.skipped == []
    assert report.warnings == []
    assert len(catalog.bets_by_fixture) == 30
    assert sum(len(b) for b in catalog.bets_by_trader.values()) == 800
    assert catalog.bets[0].stake_pence == 44800
    assert catalog.bets[0].price == Decimal("1.98")


def test_small_source_builds_typed_models_and_indexes(small_catalog):
    race, football, cricket = (small_catalog.fixtures[i] for i in (100, 200, 201))
    assert race.kind is FixtureKind.INDIVIDUAL and race.sport is Sport.HORSE_RACING
    assert race.display_name == "Ascot R1 – Runner A"
    assert football.kind is FixtureKind.PARTICIPANT and football.sport is Sport.FOOTBALL
    assert football.display_name == "Fulham v Spurs"
    assert cricket.sport is Sport.CRICKET
    assert cricket.start_time == datetime(2023, 5, 26, 12, tzinfo=UTC)
    assert small_catalog.selections["s-cs"].score == (2, 1)
    assert small_catalog.selections["s-goals"].line == Decimal("2.5")
    assert small_catalog.selections["s-home"].line is None
    assert [b.bet_id for b in small_catalog.bets_by_fixture[200]] == [3, 4, 5, 6, 7, 8]
    assert 103 not in small_catalog.bets_by_fixture


def test_sub_penny_stake_rounds_half_up_with_a_warning(small_source):
    catalog, report = load_catalog(small_source)
    assert catalog.bets[2].stake_pence == 481  # 4.805 -> 481p
    assert report.warnings == ["bet 2: sub-penny stake 4.805 rounded to 481p"]


BET = "2023-05-27 10:00:00+00:00"


@pytest.mark.parametrize(
    ("file", "row", "reason"),
    [
        ("traders.csv", "9,t-x,", "missing trader_name"),
        ("traders.csv", f"9,{T1},Dup", f"duplicate id {T1}"),
        ("markets.csv", "9,Foo,abc", "invalid integer market_id='abc'"),
        ("individual_fixtures.csv", "104,Ascot,1,notadate,R,12", "invalid datetime"),
        ("individual_fixtures.csv", "104,Ascot,1,2023-05-28T13:00:00,R,12", "invalid datetime"),
        ("participant_fixtures.csv", "202,A,B,99999,2023-05-28T12:00:00Z", "unknown participant sport_id 99999"),
        ("participant_fixtures.csv", "100,A,B,10001,2023-05-28T12:00:00Z", "duplicate id 100"),
        ("model_selections.csv", "99,s-x,999,11,Home,,2.0", "unknown fixture_id 999"),
        ("model_selections.csv", "99,s-x,200,77,Home,,2.0", "unknown market_id 77"),
        ("model_selections.csv", "99,s-x,201,22,Over,10.5,2.0", "market 22 has no settlement rule"),
        ("model_selections.csv", "99,s-x,200,1,Win,,2.0", "market 1 does not fit a participant fixture"),
        ("model_selections.csv", "99,s-x,100,11,Home,,2.0", "market 11 does not fit a individual fixture"),
        ("model_selections.csv", "99,s-x,200,11,Foo,,2.0", "invalid selection 'Foo' for market 11"),
        ("model_selections.csv", "99,s-x,100,1,Win,1.5,2.0", "unexpected value '1.5'"),
        ("model_selections.csv", "99,s-x,200,13,Over,,2.0", "missing value"),
        ("model_selections.csv", "99,s-x,200,13,Over,abc,2.0", "invalid line value 'abc'"),
        ("model_selections.csv", "99,s-x,200,13,Over,inf,2.0", "invalid line value 'inf'"),
        ("model_selections.csv", "99,s-x,200,12,Correct score,4,2.0", "invalid score value '4'"),
        ("model_selections.csv", "99,s-x,200,12,Correct score,a-b,2.0", "invalid score value 'a-b'"),
        ("model_selections.csv", "99,s-x,200,12,Correct score,1--2,2.0", "invalid score value '1--2'"),
        ("model_selections.csv", "99,s-x,200,11,Home,,x", "invalid number bottom_price='x'"),
        ("model_selections.csv", "99,s-x,200,11,Home,,NaN", "invalid number bottom_price='NaN'"),
        ("model_selections.csv", "99,s-home,200,11,Home,,2.0", "duplicate id s-home"),
        ("bets_placed.csv", f"99,s-nope,200,11,Home,,{BET},5,2,{T1}", "unknown selection_id s-nope"),
        ("bets_placed.csv", f"99,s-home,200,11,Home,,{BET},5,2,t-nope", "unknown trader_id t-nope"),
        ("bets_placed.csv", f"99,s-home,201,11,Home,,{BET},5,2,{T1}", "disagree with selection s-home"),
        ("bets_placed.csv", f"99,s-goals,200,13,Over,3.5,{BET},5,2,{T1}", "disagree with selection s-goals"),
        ("bets_placed.csv", f"99,s-home,200,11,Home,,{BET},0,2,{T1}", "stake must be positive"),
        ("bets_placed.csv", f"99,s-home,200,11,Home,,{BET},-5,2,{T1}", "stake must be positive"),
        ("bets_placed.csv", f"99,s-home,200,11,Home,,{BET},5,1.0,{T1}", "price must be greater than 1"),
        ("bets_placed.csv", f"abc,s-home,200,11,Home,,{BET},5,2,{T1}", "invalid integer ='abc'"),
        ("bets_placed.csv", f"0,s-home,200,11,Home,,{BET},5,2,{T1}", "duplicate id 0"),
        ("bets_placed.csv", f"99,s-home,200,11,Home,,,5,2,{T1}", "missing bet_time"),
    ],
)
def test_bad_rows_are_skipped_and_reported(tmp_path, file, row, reason):
    source = write_source(tmp_path / "src", extra={file: [row]})
    catalog, report = load_catalog(source)
    assert len(report.skipped) == 1
    skipped = report.skipped[0]
    assert skipped.file == file
    assert reason in skipped.reason
    base_rows = {"traders.csv": 2, "markets.csv": 12, "model_selections.csv": 12}
    if file in base_rows:
        assert report.loaded[file.removesuffix(".csv")] == base_rows[file]
    assert len(catalog.bets) == 12  # base bets unaffected


def test_skipped_row_number_is_the_file_line(tmp_path):
    source = write_source(tmp_path / "src", extra={"traders.csv": ["9,t-x,"]})
    _, report = load_catalog(source)
    assert report.skipped[0].row_number == 4  # header + 2 base rows + this one


def test_parse_datetime_handles_both_source_formats():
    expected = datetime(2023, 5, 28, 13, tzinfo=UTC)
    assert parse_datetime("2023-05-28T13:00:00Z") == expected
    assert parse_datetime("2023-05-28 15:00:00+02:00") == expected
    with pytest.raises(ValueError):
        parse_datetime("2023-05-28 13:00:00")


@pytest.mark.parametrize(("stake", "pence"), [("448.0", 44800), ("4.805", 481), ("4.804", 480), ("0.005", 1)])
def test_stake_to_pence_rounds_half_up(stake, pence):
    assert stake_to_pence(Decimal(stake)) == pence


def test_parse_score():
    assert parse_score("4-1") == (4, 1)
    for bad in ("4", "a-1", "1--2"):
        with pytest.raises(ValueError):
            parse_score(bad)
