"""CSV round trip for each output file, missing files read as empty, and atomic writes."""

from datetime import UTC, datetime

import pytest

from app.domain.enums import FixtureKind, HistoryAction, Outcome
from app.repository import output_store
from app.repository.output_store import BetResolution, OutputStore, StoredResult

NOW = datetime(2026, 1, 1, 12, tzinfo=UTC)


def test_missing_files_read_as_empty(output_dir):
    store = OutputStore(output_dir)
    assert output_dir.is_dir()
    assert store.load_results() == {}
    assert store.load_resolutions() == {}
    assert store.load_history() == []


def test_results_round_trip(output_dir):
    store = OutputStore(output_dir)
    results = {
        2: StoredResult(2, FixtureKind.INDIVIDUAL, {"kind": "individual", "position": "WON"}, "Ann", NOW),
        1: StoredResult(1, FixtureKind.PARTICIPANT, {"kind": "participant", "total_cards": None}, "Bo, Jr", NOW),
    }
    store.save_results(results)
    assert store.load_results() == results
    lines = (output_dir / output_store.RESULTS_FILE).read_text().splitlines()
    assert lines[0] == ",".join(output_store.RESULTS_HEADER)
    assert lines[1].startswith("1,participant,")  # sorted by fixture_id


def test_resolutions_round_trip(output_dir):
    store = OutputStore(output_dir)
    resolutions = {
        5: BetResolution(5, 10, Outcome.WON, 1234, NOW),
        3: BetResolution(3, 10, Outcome.LOST, -500, NOW),
    }
    store.save_resolutions(resolutions)
    assert store.load_resolutions() == resolutions
    lines = (output_dir / output_store.RESOLUTIONS_FILE).read_text().splitlines()
    assert lines[1].startswith("3,10,LOST,-500,")


def test_history_appends_with_increasing_ids(output_dir):
    store = OutputStore(output_dir)
    history = store.append_history(
        [],
        fixture_id=7,
        action=HistoryAction.RESOLVE,
        old_inputs=None,
        new_inputs={"kind": "individual", "position": "WON"},
        operator_name="Ann",
        changed_at=NOW,
    )
    history = store.append_history(
        history,
        fixture_id=7,
        action=HistoryAction.CLEAR,
        old_inputs={"kind": "individual", "position": "WON"},
        new_inputs=None,
        operator_name="Bo",
        changed_at=NOW,
    )
    assert [h.id for h in history] == [1, 2]
    assert store.load_history() == history
    assert history[1].action is HistoryAction.CLEAR and history[1].new_inputs is None


def test_failed_write_leaves_previous_file_and_no_temp_file(output_dir, monkeypatch):
    store = OutputStore(output_dir)
    original = {1: BetResolution(1, 10, Outcome.WON, 100, NOW)}
    store.save_resolutions(original)

    def boom(*_args):
        raise OSError("disk full")

    monkeypatch.setattr(output_store.os, "replace", boom)
    with pytest.raises(OSError, match="disk full"):
        store.save_resolutions({})
    assert store.load_resolutions() == original
    assert [p.name for p in output_dir.iterdir()] == [output_store.RESOLUTIONS_FILE]
