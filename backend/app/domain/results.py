"""Operator input payloads, one shape per fixture kind."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, NonNegativeInt, TypeAdapter, model_validator

from app.domain.enums import FirstToScore, InputField, RacePosition


class ParticipantResult(BaseModel):
    """Known inputs for a participant fixture. A missing/None field means "not known yet"."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    kind: Literal["participant"] = "participant"
    home_score: NonNegativeInt | None = None
    away_score: NonNegativeInt | None = None
    first_to_score: FirstToScore | None = None
    total_cards: NonNegativeInt | None = None
    total_corners: NonNegativeInt | None = None
    runs_20_inns1: NonNegativeInt | None = None
    runs_20_inns2: NonNegativeInt | None = None

    @model_validator(mode="after")
    def _check_shape(self) -> "ParticipantResult":
        if (self.home_score is None) != (self.away_score is None):
            raise ValueError("home_score and away_score must be given together")
        if not self.provided_fields():
            raise ValueError("at least one result field must be given")
        return self

    @property
    def total_goals(self) -> int | None:
        if self.home_score is None or self.away_score is None:
            return None
        return self.home_score + self.away_score

    def provided_fields(self) -> set[InputField]:
        values = {
            InputField.SCORE: self.home_score,
            InputField.FIRST_TO_SCORE: self.first_to_score,
            InputField.TOTAL_CARDS: self.total_cards,
            InputField.TOTAL_CORNERS: self.total_corners,
            InputField.RUNS_20_INNS1: self.runs_20_inns1,
            InputField.RUNS_20_INNS2: self.runs_20_inns2,
        }
        return {field for field, value in values.items() if value is not None}


class IndividualResult(BaseModel):
    """The finishing category of the single runner in an individual fixture."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    kind: Literal["individual"] = "individual"
    position: RacePosition

    def provided_fields(self) -> set[InputField]:
        return {InputField.POSITION}


FixtureResult = ParticipantResult | IndividualResult
FixtureResultInput = Annotated[FixtureResult, Field(discriminator="kind")]

fixture_result_adapter: TypeAdapter[FixtureResult] = TypeAdapter(FixtureResultInput)
