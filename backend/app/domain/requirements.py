"""Which operator inputs a fixture needs, derived from the markets that have selections on it."""

from collections.abc import Iterable

from app.domain.enums import FirstToScore, FixtureKind, InputField
from app.domain.models import Fixture, Selection
from app.domain.results import FixtureResult, ParticipantResult
from app.domain.settlement import RULES

_ORDER = list(InputField)


def input_field_for(market_id: int) -> InputField:
    return RULES[market_id].input_field


def required_inputs(selections: Iterable[Selection]) -> list[InputField]:
    fields = {input_field_for(s.market_id) for s in selections}
    return sorted(fields, key=_ORDER.index)


class InvalidResult(ValueError):
    """The result payload does not fit the fixture."""


def validate_result(
    fixture: Fixture, required: Iterable[InputField], result: FixtureResult
) -> None:
    """Check a payload against its fixture. Raises InvalidResult with a readable message."""
    if result.kind != fixture.kind:
        raise InvalidResult(
            f"fixture {fixture.fixture_id} is a {fixture.kind} fixture, got a {result.kind} result"
        )
    unexpected = result.provided_fields() - set(required)
    if unexpected:
        names = ", ".join(sorted(unexpected))
        raise InvalidResult(f"fixture {fixture.fixture_id} does not take: {names}")
    if fixture.kind is FixtureKind.PARTICIPANT:
        assert isinstance(result, ParticipantResult)
        _check_first_to_score(result)


def _check_first_to_score(result: ParticipantResult) -> None:
    if result.first_to_score is None or result.total_goals is None:
        return
    nil_nil = result.total_goals == 0
    no_scorer = result.first_to_score is FirstToScore.NONE
    if no_scorer and not nil_nil:
        raise InvalidResult("first_to_score NONE requires a 0-0 score")
    if nil_nil and not no_scorer:
        raise InvalidResult("a 0-0 score requires first_to_score NONE")
