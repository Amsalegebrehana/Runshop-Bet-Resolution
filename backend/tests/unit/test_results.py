import pytest
from pydantic import ValidationError

from app.domain.enums import FirstToScore, InputField, RacePosition
from app.domain.results import IndividualResult, ParticipantResult, fixture_result_adapter


def test_provided_fields_lists_only_known_inputs():
    result = ParticipantResult(home_score=1, away_score=0, total_corners=4)
    assert result.provided_fields() == {InputField.SCORE, InputField.TOTAL_CORNERS}
    assert result.total_goals == 1
    assert IndividualResult(position=RacePosition.WON).provided_fields() == {InputField.POSITION}


def test_total_goals_unknown_without_score():
    assert ParticipantResult(first_to_score=FirstToScore.NONE).total_goals is None


@pytest.mark.parametrize(
    ("payload", "message"),
    [
        ({"home_score": 1}, "must be given together"),
        ({"away_score": 1}, "must be given together"),
        ({}, "at least one result field"),
        ({"total_cards": -1}, "greater than or equal to 0"),
        ({"total_cards": 1.5}, "valid integer"),
        ({"total_cards": 1, "unknown": 2}, "Extra inputs"),
    ],
)
def test_participant_payload_validation(payload, message):
    with pytest.raises(ValidationError, match=message):
        ParticipantResult(**payload)


def test_discriminated_union_picks_shape_by_kind():
    assert isinstance(
        fixture_result_adapter.validate_python({"kind": "individual", "position": "PLACED"}),
        IndividualResult,
    )
    assert isinstance(
        fixture_result_adapter.validate_python({"kind": "participant", "total_cards": 2}),
        ParticipantResult,
    )
    with pytest.raises(ValidationError):
        fixture_result_adapter.validate_python({"kind": "other"})
