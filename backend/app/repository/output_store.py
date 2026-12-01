"""Read/write the three output CSVs. Every write is atomic (temp file + os.replace)."""

import csv
import json
import os
import tempfile
import threading
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

from app.domain.enums import FixtureKind, HistoryAction, Outcome

RESULTS_FILE = "fixture_results.csv"
RESOLUTIONS_FILE = "bet_resolutions.csv"
HISTORY_FILE = "resolution_history.csv"

RESULTS_HEADER = ["fixture_id", "kind", "inputs_json", "operator_name", "updated_at"]
RESOLUTIONS_HEADER = ["bet_id", "fixture_id", "outcome", "pnl_pence", "resolved_at"]
HISTORY_HEADER = [
    "id",
    "fixture_id",
    "action",
    "old_inputs_json",
    "new_inputs_json",
    "operator_name",
    "changed_at",
]

Inputs = dict[str, Any]


@dataclass(frozen=True)
class StoredResult:
    fixture_id: int
    kind: FixtureKind
    inputs: Inputs
    operator_name: str
    updated_at: datetime


@dataclass(frozen=True)
class BetResolution:
    bet_id: int
    fixture_id: int
    outcome: Outcome
    pnl_pence: int
    resolved_at: datetime


@dataclass(frozen=True)
class HistoryEntry:
    id: int
    fixture_id: int
    action: HistoryAction
    old_inputs: Inputs | None
    new_inputs: Inputs | None
    operator_name: str
    changed_at: datetime


def _dump_json(value: Inputs | None) -> str:
    return "" if value is None else json.dumps(value, sort_keys=True, separators=(",", ":"))


def _load_json(raw: str) -> Inputs | None:
    return json.loads(raw) if raw else None


class OutputStore:
    def __init__(self, output_dir: Path) -> None:
        self.output_dir = output_dir
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()

    # ------------------------------------------------------------ low-level I/O

    def _path(self, name: str) -> Path:
        return self.output_dir / name

    def _read(self, name: str) -> list[dict[str, str]]:
        path = self._path(name)
        if not path.exists():
            return []
        with path.open(newline="", encoding="utf-8") as fh:
            return list(csv.DictReader(fh))

    def _write(self, name: str, header: list[str], rows: Iterable[list[object]]) -> None:
        path = self._path(name)
        fd, tmp = tempfile.mkstemp(dir=self.output_dir, prefix=f".{name}.", suffix=".tmp")
        try:
            with os.fdopen(fd, "w", newline="", encoding="utf-8") as fh:
                writer = csv.writer(fh)
                writer.writerow(header)
                writer.writerows(rows)
                fh.flush()
                os.fsync(fh.fileno())
            os.replace(tmp, path)
        except BaseException:
            Path(tmp).unlink(missing_ok=True)
            raise

    # ------------------------------------------------------------ fixture results

    def load_results(self) -> dict[int, StoredResult]:
        results = {}
        for row in self._read(RESULTS_FILE):
            result = StoredResult(
                fixture_id=int(row["fixture_id"]),
                kind=FixtureKind(row["kind"]),
                inputs=json.loads(row["inputs_json"]),
                operator_name=row["operator_name"],
                updated_at=datetime.fromisoformat(row["updated_at"]),
            )
            results[result.fixture_id] = result
        return results

    def save_results(self, results: dict[int, StoredResult]) -> None:
        self._write(
            RESULTS_FILE,
            RESULTS_HEADER,
            (
                [r.fixture_id, r.kind, _dump_json(r.inputs), r.operator_name, r.updated_at.isoformat()]
                for r in sorted(results.values(), key=lambda r: r.fixture_id)
            ),
        )

    # ------------------------------------------------------------ bet resolutions

    def load_resolutions(self) -> dict[int, BetResolution]:
        resolutions = {}
        for row in self._read(RESOLUTIONS_FILE):
            res = BetResolution(
                bet_id=int(row["bet_id"]),
                fixture_id=int(row["fixture_id"]),
                outcome=Outcome(row["outcome"]),
                pnl_pence=int(row["pnl_pence"]),
                resolved_at=datetime.fromisoformat(row["resolved_at"]),
            )
            resolutions[res.bet_id] = res
        return resolutions

    def save_resolutions(self, resolutions: dict[int, BetResolution]) -> None:
        self._write(
            RESOLUTIONS_FILE,
            RESOLUTIONS_HEADER,
            (
                [r.bet_id, r.fixture_id, r.outcome, r.pnl_pence, r.resolved_at.isoformat()]
                for r in sorted(resolutions.values(), key=lambda r: r.bet_id)
            ),
        )

    # ------------------------------------------------------------ history (append-only)

    def load_history(self) -> list[HistoryEntry]:
        return [
            HistoryEntry(
                id=int(row["id"]),
                fixture_id=int(row["fixture_id"]),
                action=HistoryAction(row["action"]),
                old_inputs=_load_json(row["old_inputs_json"]),
                new_inputs=_load_json(row["new_inputs_json"]),
                operator_name=row["operator_name"],
                changed_at=datetime.fromisoformat(row["changed_at"]),
            )
            for row in self._read(HISTORY_FILE)
        ]

    def append_history(
        self,
        history: list[HistoryEntry],
        *,
        fixture_id: int,
        action: HistoryAction,
        old_inputs: Inputs | None,
        new_inputs: Inputs | None,
        operator_name: str,
        changed_at: datetime,
    ) -> list[HistoryEntry]:
        """Return a new history list with one entry appended, and persist it."""
        entry = HistoryEntry(
            id=max((h.id for h in history), default=0) + 1,
            fixture_id=fixture_id,
            action=action,
            old_inputs=old_inputs,
            new_inputs=new_inputs,
            operator_name=operator_name,
            changed_at=changed_at,
        )
        updated = [*history, entry]
        self._write(
            HISTORY_FILE,
            HISTORY_HEADER,
            (
                [
                    h.id,
                    h.fixture_id,
                    h.action,
                    _dump_json(h.old_inputs),
                    _dump_json(h.new_inputs),
                    h.operator_name,
                    h.changed_at.isoformat(),
                ]
                for h in updated
            ),
        )
        return updated
