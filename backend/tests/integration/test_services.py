"""Service behaviour on the small hand-made dataset: settlement, statuses, filters, startup rebuild."""

from datetime import UTC, datetime

import pytest

from app.domain.enums import BetStatus, FixtureKind, FixtureStatus, HistoryAction, RacePosition, Sport
from app.domain.requirements import InvalidResult
from app.domain.results import IndividualResult, ParticipantResult
from app.domain.settlement import SettlementError
from app.repository.output_store import RESOLUTIONS_FILE, RESULTS_FILE, OutputStore, StoredResult
from app.services.errors import NotFound
from app.services.query_service import QueryService
from app.services.resolution_service import ResolutionService
from tests.helpers import T1, T2, StepClock


def statuses(queries: QueryService, fixture_id: int) -> dict[str, BetStatus]:
    return {b.selection_id: b.status for b in queries.fixture_detail(fixture_id).bets}


def test_fixture_statuses_cover_no_bets_pending_partial_resolved(services):
    resolution, queries = services
    status = {s.fixture_id: s.status for s in queries.fixture_summaries()}
    assert status[103] is FixtureStatus.NO_BETS
    assert status[200] is FixtureStatus.PENDING

    resolution.resolve(200, ParticipantResult(home_score=2, away_score=1), "Ann")
    assert queries.fixture_detail(200).summary.status is FixtureStatus.PARTIAL
    assert statuses(queries, 200) == {
        "s-home": BetStatus.WON,
        "s-cs": BetStatus.WON,
        "s-goals": BetStatus.WON,
        "s-cards": BetStatus.PENDING,
        "s-corners": BetStatus.PENDING,
        "s-fts": BetStatus.PENDING,
    }

    resolution.resolve(
        200,
        ParticipantResult(
            home_score=2, away_score=1, first_to_score="AWAY", total_cards=2, total_corners=9
        ),
        "Ann",
    )
    detail = queries.fixture_detail(200)
    assert detail.summary.status is FixtureStatus.RESOLVED
    assert detail.summary.settled_count == 6
    assert statuses(queries, 200)["s-fts"] is BetStatus.LOST


def test_line_tie_is_rejected_and_leaves_state_untouched(services, output_dir):
    resolution, queries = services
    with pytest.raises(SettlementError):
        resolution.resolve(200, ParticipantResult(total_cards=3), "Ann")  # line is "3" in the fixture data
    assert resolution.results == {} and resolution.resolutions == {} and resolution.history == []
    assert not (output_dir / RESULTS_FILE).read_text().strip().count("\n")


def test_resolve_unknown_fixture_and_invalid_result(services):
    resolution, _ = services
    with pytest.raises(NotFound):
        resolution.resolve(999, ParticipantResult(total_cards=1), "Ann")
    with pytest.raises(InvalidResult):
        resolution.resolve(100, ParticipantResult(total_cards=1), "Ann")


def test_clear_errors(services):
    resolution, _ = services
    with pytest.raises(NotFound, match="not found"):
        resolution.clear(999, "Ann")
    with pytest.raises(NotFound, match="has no result"):
        resolution.clear(100, "Ann")


def test_summary_filters(services):
    resolution, queries = services
    resolution.resolve(100, IndividualResult(position=RacePosition.WON), "Ann")
    ids = lambda **kw: [s.fixture_id for s in queries.fixture_summaries(**kw)]  # noqa: E731
    assert ids() == [201, 200, 100, 101, 102, 103]  # by start time
    assert ids(sport=Sport.CRICKET) == [201]
    assert ids(q="  nantes ") == [102, 103]
    assert ids(q="runner b") == [101]
    assert ids(q="spurs") == [200]
    assert ids(status=FixtureStatus.RESOLVED) == [100]
    assert ids(sport=Sport.HORSE_RACING, status=FixtureStatus.PENDING) == [101, 102]


def test_bet_filters(services):
    resolution, queries = services
    resolution.resolve(201, ParticipantResult(home_score=3, away_score=3), "Ann")
    ids = lambda **kw: [b.bet_id for b in queries.bets(**kw)]  # noqa: E731
    assert len(ids()) == 12
    assert ids(trader_id=T2) == [2, 3, 9, 10, 11]
    assert ids(fixture_id=201) == [9, 10, 11]
    assert ids(market_id=11) == [3, 9]
    assert ids(status=BetStatus.WON) == [9]
    assert ids(status=BetStatus.PENDING, fixture_id=201) == [10, 11]
    assert ids(trader_id=T1, market_id=11) == []


def test_trader_pnl(services):
    resolution, queries = services
    resolution.resolve(100, IndividualResult(position=RacePosition.WON), "Ann")  # T1 +£20
    resolution.resolve(101, IndividualResult(position=RacePosition.UNPLACED), "Ann")  # T1 -£10
    alice = queries.trader_pnl(T1)
    assert (alice.total_pnl_pence, alice.settled_count, alice.pending_count) == (1000, 2, 5)
    assert [p.cumulative_pnl_pence for p in alice.series] == [2000, 1000]
    assert [t.trader_name for t in queries.all_trader_pnl()] == ["Alice", "Bob"]
    with pytest.raises(NotFound):
        queries.trader_pnl("t-nope")


def test_history_requires_known_fixture(services):
    _, queries = services
    with pytest.raises(NotFound):
        queries.history(999)
    assert queries.history(100) == []


def test_restart_rebuilds_resolutions_from_results(small_catalog, output_dir):
    first = ResolutionService(small_catalog, OutputStore(output_dir), StepClock())
    first.resolve(102, IndividualResult(position=RacePosition.WON), "Ann")
    before = first.resolutions
    (output_dir / RESOLUTIONS_FILE).unlink()

    second = ResolutionService(small_catalog, OutputStore(output_dir), StepClock())
    assert second.resolutions == before  # resolved_at comes from the stored result, so identical
    assert OutputStore(output_dir).load_resolutions() == before
    assert [h.action for h in second.history] == [HistoryAction.RESOLVE]


@pytest.mark.parametrize(
    ("fixture_id", "inputs"),
    [
        (999, {"kind": "individual", "position": "WON"}),  # unknown fixture
        (100, {"kind": "individual", "position": "FIRST"}),  # payload no longer valid
        (100, {"kind": "participant", "total_cards": 1}),  # wrong kind for the fixture
        (200, {"kind": "participant", "total_cards": 3}),  # settles to a line tie
    ],
)
def test_restart_drops_stored_results_that_no_longer_apply(
    small_catalog, output_dir, fixture_id, inputs
):
    when = datetime(2026, 1, 1, tzinfo=UTC)
    OutputStore(output_dir).save_results(
        {
            fixture_id: StoredResult(fixture_id, FixtureKind(inputs["kind"]), inputs, "Ann", when),
            101: StoredResult(
                101, FixtureKind.INDIVIDUAL, {"kind": "individual", "position": "PLACED"}, "Ann", when
            ),
        }
    )
    service = ResolutionService(small_catalog, OutputStore(output_dir), StepClock())
    assert list(service.results) == [101]
    assert list(OutputStore(output_dir).load_results()) == [101]
    assert [r.bet_id for r in service.resolutions.values()] == [1]


def test_default_clock_is_aware_utc():
    from datetime import timedelta

    from app.services.resolution_service import utc_now

    now = utc_now()
    assert now.tzinfo is UTC
    assert abs(datetime.now(UTC) - now) < timedelta(seconds=5)
