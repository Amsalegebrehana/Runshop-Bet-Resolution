from datetime import UTC, datetime

import pytest

from app.domain.enums import FirstToScore, InputField, RacePosition, Sport
from app.domain.models import IndividualFixture, ParticipantFixture
from app.domain.requirements import InvalidResult, required_inputs, validate_result
from app.domain.results import IndividualResult, ParticipantResult
from app.loaders.csv_loader import load_catalog
from tests.helpers import PROJECT_ROOT

I = InputField


@pytest.fixture(scope="module")
def real_catalog():
    return load_catalog(PROJECT_ROOT)[0]


@pytest.mark.parametrize(
    ("fixture_id", "expected"),
    [
        (5972107, [I.SCORE, I.FIRST_TO_SCORE, I.TOTAL_CARDS, I.TOTAL_CORNERS]),
        (3642596, [I.SCORE, I.RUNS_20_INNS1, I.RUNS_20_INNS2]),
        (2663119, [I.SCORE, I.RUNS_20_INNS1]),
        (7207152, [I.SCORE, I.FIRST_TO_SCORE]),
        (1024457, [I.SCORE]),
        (2718302, [I.POSITION]),
        (3163925, []),  # racing fixture with no selections
    ],
)
def test_required_inputs_for_real_fixtures(real_catalog, fixture_id, expected):
    selections = real_catalog.selections_by_fixture.get(fixture_id, [])
    assert required_inputs(selections) == expected


NOW = datetime(2023, 5, 28, tzinfo=UTC)
FOOTBALL = ParticipantFixture(
    fixture_id=1, sport_id=10001, sport=Sport.FOOTBALL, start_time=NOW, home="H", away="A"
)
RACE = IndividualFixture(
    fixture_id=2,
    sport_id=12,
    sport=Sport.HORSE_RACING,
    start_time=NOW,
    event_name="Ascot",
    event_number=1,
    runner="R",
)
ALL_FOOTBALL = [I.SCORE, I.FIRST_TO_SCORE, I.TOTAL_CARDS]


@pytest.mark.parametrize(
    ("fixture", "required", "result", "message"),
    [
        (FOOTBALL, ALL_FOOTBALL, IndividualResult(position=RacePosition.WON), "got a individual"),
        (RACE, [I.POSITION], ParticipantResult(total_cards=1), "got a participant"),
        (FOOTBALL, [I.SCORE], ParticipantResult(total_corners=3), "does not take: total_corners"),
        (
            FOOTBALL,
            ALL_FOOTBALL,
            ParticipantResult(home_score=1, away_score=0, first_to_score=FirstToScore.NONE),
            "NONE requires a 0-0",
        ),
        (
            FOOTBALL,
            ALL_FOOTBALL,
            ParticipantResult(home_score=0, away_score=0, first_to_score=FirstToScore.HOME),
            "0-0 score requires first_to_score NONE",
        ),
    ],
)
def test_validate_result_rejects(fixture, required, result, message):
    with pytest.raises(InvalidResult, match=message):
        validate_result(fixture, required, result)


@pytest.mark.parametrize(
    ("fixture", "required", "result"),
    [
        (FOOTBALL, ALL_FOOTBALL, ParticipantResult(home_score=0, away_score=0, first_to_score="NONE")),
        (FOOTBALL, ALL_FOOTBALL, ParticipantResult(home_score=2, away_score=0, first_to_score="AWAY")),
        (FOOTBALL, ALL_FOOTBALL, ParticipantResult(first_to_score=FirstToScore.NONE)),  # no score yet
        (FOOTBALL, ALL_FOOTBALL, ParticipantResult(home_score=0, away_score=0)),  # no scorer yet
        (RACE, [I.POSITION], IndividualResult(position=RacePosition.UNPLACED)),
    ],
)
def test_validate_result_accepts(fixture, required, result):
    validate_result(fixture, required, result)
