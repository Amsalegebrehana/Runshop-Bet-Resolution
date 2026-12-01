"""Resolve, re-resolve and clear fixture results. Holds the in-memory settlement state."""

import logging
from collections.abc import Callable
from datetime import UTC, datetime

from pydantic import ValidationError

from app.domain.enums import HistoryAction
from app.domain.pnl import bet_pnl_pence
from app.domain.requirements import InvalidResult, required_inputs, validate_result
from app.domain.results import FixtureResult, fixture_result_adapter
from app.domain.settlement import SettlementError, settle
from app.loaders.csv_loader import Catalog
from app.repository.output_store import (
    BetResolution,
    HistoryEntry,
    OutputStore,
    StoredResult,
)
from app.services.errors import NotFound

logger = logging.getLogger(__name__)

Clock = Callable[[], datetime]


def utc_now() -> datetime:
    return datetime.now(UTC)


class ResolutionService:
    def __init__(self, catalog: Catalog, store: OutputStore, clock: Clock = utc_now) -> None:
        self.catalog = catalog
        self.store = store
        self.clock = clock
        self.results: dict[int, StoredResult] = {}
        self.resolutions: dict[int, BetResolution] = {}
        self.history: list[HistoryEntry] = []
        self._rebuild()

    # ------------------------------------------------------------ startup

    def _rebuild(self) -> None:
        """Load results and history, then regenerate bet_resolutions.csv from the results."""
        with self.store.lock:
            self.history = self.store.load_history()
            for fixture_id, stored in self.store.load_results().items():
                try:
                    result = self._validated(fixture_id, stored.inputs)
                    settled = self._settle(fixture_id, result, stored.updated_at)
                except (NotFound, InvalidResult, ValidationError, SettlementError) as exc:
                    logger.warning("dropping stored result for fixture %s: %s", fixture_id, exc)
                    continue
                self.results[fixture_id] = stored
                self.resolutions.update(settled)
            self.store.save_results(self.results)
            self.store.save_resolutions(self.resolutions)

    # ------------------------------------------------------------ commands

    def resolve(self, fixture_id: int, result: FixtureResult, operator_name: str) -> None:
        """Replace the fixture's result with `result` and re-settle all its bets."""
        self._check_fixture(fixture_id, result)
        inputs = result.model_dump(mode="json")
        with self.store.lock:
            old = self.results.get(fixture_id)
            if old is not None and old.inputs == inputs:
                return
            now = self.clock()
            settled = self._settle(fixture_id, result, now)
            fixture = self.catalog.fixtures[fixture_id]
            self.results[fixture_id] = StoredResult(
                fixture_id, fixture.kind, inputs, operator_name, now
            )
            self._replace_fixture_resolutions(fixture_id, settled)
            self.store.save_results(self.results)
            self.store.save_resolutions(self.resolutions)
            self.history = self.store.append_history(
                self.history,
                fixture_id=fixture_id,
                action=HistoryAction.RESOLVE if old is None else HistoryAction.UPDATE,
                old_inputs=None if old is None else old.inputs,
                new_inputs=inputs,
                operator_name=operator_name,
                changed_at=now,
            )

    def clear(self, fixture_id: int, operator_name: str) -> None:
        """Remove the fixture's result; all its bets go back to pending."""
        if fixture_id not in self.catalog.fixtures:
            raise NotFound(f"fixture {fixture_id} not found")
        with self.store.lock:
            old = self.results.pop(fixture_id, None)
            if old is None:
                raise NotFound(f"fixture {fixture_id} has no result")
            self._replace_fixture_resolutions(fixture_id, {})
            self.store.save_results(self.results)
            self.store.save_resolutions(self.resolutions)
            self.history = self.store.append_history(
                self.history,
                fixture_id=fixture_id,
                action=HistoryAction.CLEAR,
                old_inputs=old.inputs,
                new_inputs=None,
                operator_name=operator_name,
                changed_at=self.clock(),
            )

    # ------------------------------------------------------------ helpers

    def _check_fixture(self, fixture_id: int, result: FixtureResult) -> None:
        fixture = self.catalog.fixtures.get(fixture_id)
        if fixture is None:
            raise NotFound(f"fixture {fixture_id} not found")
        selections = self.catalog.selections_by_fixture.get(fixture_id, [])
        validate_result(fixture, required_inputs(selections), result)

    def _validated(self, fixture_id: int, inputs: dict[str, object]) -> FixtureResult:
        result = fixture_result_adapter.validate_python(inputs)
        self._check_fixture(fixture_id, result)
        return result

    def _settle(
        self, fixture_id: int, result: FixtureResult, resolved_at: datetime
    ) -> dict[int, BetResolution]:
        settled: dict[int, BetResolution] = {}
        for selection in self.catalog.selections_by_fixture.get(fixture_id, []):
            outcome = settle(selection, result)
            if outcome is None:
                continue
            for bet in self.catalog.bets_by_selection.get(selection.selection_id, []):
                settled[bet.bet_id] = BetResolution(
                    bet_id=bet.bet_id,
                    fixture_id=fixture_id,
                    outcome=outcome,
                    pnl_pence=bet_pnl_pence(bet.stake_pence, bet.price, outcome),
                    resolved_at=resolved_at,
                )
        return settled

    def _replace_fixture_resolutions(
        self, fixture_id: int, settled: dict[int, BetResolution]
    ) -> None:
        kept = {k: v for k, v in self.resolutions.items() if v.fixture_id != fixture_id}
        self.resolutions = kept | settled
