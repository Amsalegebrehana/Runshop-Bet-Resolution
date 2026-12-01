"""Parse and validate the read-only source CSVs into an in-memory Catalog.

Bad rows are skipped and recorded in a LoadReport rather than stopping the server.
"""

import csv
import logging
from collections import defaultdict
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path

from app.domain.enums import FixtureKind, PARTICIPANT_SPORTS, Sport
from app.domain.models import (
    Bet,
    Fixture,
    IndividualFixture,
    Market,
    ParticipantFixture,
    Selection,
    Trader,
)
from app.domain.settlement import RULES

logger = logging.getLogger(__name__)


class SkipRow(Exception):
    """A row that fails validation; the message is the reason recorded in the report."""


@dataclass(frozen=True)
class SkippedRow:
    file: str
    row_number: int
    reason: str


@dataclass
class LoadReport:
    loaded: dict[str, int] = field(default_factory=dict)
    skipped: list[SkippedRow] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class Catalog:
    traders: dict[str, Trader]
    markets: dict[int, Market]
    fixtures: dict[int, Fixture]
    selections: dict[str, Selection]
    bets: dict[int, Bet]
    selections_by_fixture: dict[int, list[Selection]]
    bets_by_selection: dict[str, list[Bet]]
    bets_by_fixture: dict[int, list[Bet]]
    bets_by_trader: dict[str, list[Bet]]

    @classmethod
    def build(
        cls,
        traders: dict[str, Trader],
        markets: dict[int, Market],
        fixtures: dict[int, Fixture],
        selections: dict[str, Selection],
        bets: dict[int, Bet],
    ) -> "Catalog":
        sel_by_fixture: dict[int, list[Selection]] = defaultdict(list)
        for sel in selections.values():
            sel_by_fixture[sel.fixture_id].append(sel)
        by_sel: dict[str, list[Bet]] = defaultdict(list)
        by_fixture: dict[int, list[Bet]] = defaultdict(list)
        by_trader: dict[str, list[Bet]] = defaultdict(list)
        for bet in sorted(bets.values(), key=lambda b: b.bet_id):
            by_sel[bet.selection_id].append(bet)
            by_fixture[bet.fixture_id].append(bet)
            by_trader[bet.trader_id].append(bet)
        return cls(
            traders=traders,
            markets=markets,
            fixtures=fixtures,
            selections=selections,
            bets=bets,
            selections_by_fixture=dict(sel_by_fixture),
            bets_by_selection=dict(by_sel),
            bets_by_fixture=dict(by_fixture),
            bets_by_trader=dict(by_trader),
        )


# ---------------------------------------------------------------- field parsers


def _req(row: dict[str, str], key: str) -> str:
    value = (row.get(key) or "").strip()
    if not value:
        raise SkipRow(f"missing {key}")
    return value


def _int(row: dict[str, str], key: str) -> int:
    raw = _req(row, key)
    try:
        return int(raw)
    except ValueError:
        raise SkipRow(f"invalid integer {key}={raw!r}") from None


def _decimal(row: dict[str, str], key: str) -> Decimal:
    raw = _req(row, key)
    try:
        value = Decimal(raw)
    except InvalidOperation:
        raise SkipRow(f"invalid number {key}={raw!r}") from None
    if not value.is_finite():
        raise SkipRow(f"invalid number {key}={raw!r}")
    return value


def parse_datetime(raw: str) -> datetime:
    """Parse ISO-8601 with 'Z' or an offset, as found in the source data, into aware UTC."""
    value = datetime.fromisoformat(raw.strip())
    if value.tzinfo is None:
        raise ValueError(f"datetime has no timezone: {raw!r}")
    return value.astimezone(UTC)


def _datetime(row: dict[str, str], key: str) -> datetime:
    raw = _req(row, key)
    try:
        return parse_datetime(raw)
    except ValueError:
        raise SkipRow(f"invalid datetime {key}={raw!r}") from None


def stake_to_pence(stake: Decimal) -> int:
    return int((stake * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def parse_score(raw: str) -> tuple[int, int]:
    home, sep, away = raw.partition("-")
    if not sep:
        raise ValueError(f"invalid score {raw!r}")
    h, a = int(home), int(away)
    if h < 0 or a < 0:
        raise ValueError(f"invalid score {raw!r}")
    return h, a


# ---------------------------------------------------------------- generic reader


def _rows(path: Path) -> Iterator[tuple[int, dict[str, str]]]:
    """Yield (row_number, row); row_number is the 1-based line number in the file."""
    with path.open(newline="", encoding="utf-8") as fh:
        for index, row in enumerate(csv.DictReader(fh), start=2):
            yield index, row


def _load[K, V](
    path: Path,
    report: LoadReport,
    parse: Callable[[dict[str, str]], V],
    key: Callable[[V], K],
    existing: dict[K, V] | None = None,
) -> dict[K, V]:
    items: dict[K, V] = {} if existing is None else existing
    count = 0
    for row_number, row in _rows(path):
        try:
            item = parse(row)
            if key(item) in items:
                raise SkipRow(f"duplicate id {key(item)}")
        except SkipRow as exc:
            skipped = SkippedRow(path.name, row_number, str(exc))
            report.skipped.append(skipped)
            logger.warning("skipped %s row %d: %s", path.name, row_number, exc)
            continue
        items[key(item)] = item
        count += 1
    report.loaded[path.stem] = count
    return items


# ---------------------------------------------------------------- loader


def load_catalog(source_dir: Path) -> tuple[Catalog, LoadReport]:
    report = LoadReport()

    traders = _load(
        source_dir / "traders.csv",
        report,
        lambda r: Trader(trader_id=_req(r, "trader_id"), name=_req(r, "trader_name")),
        lambda t: t.trader_id,
    )
    markets = _load(
        source_dir / "markets.csv",
        report,
        lambda r: Market(market_id=_int(r, "market_id"), name=_req(r, "market_name")),
        lambda m: m.market_id,
    )

    def individual(r: dict[str, str]) -> Fixture:
        return IndividualFixture(
            fixture_id=_int(r, "fixture_id"),
            sport_id=_int(r, "sport_id"),
            sport=Sport.HORSE_RACING,
            start_time=_datetime(r, "event_start_time"),
            event_name=_req(r, "event_name"),
            event_number=_int(r, "event_number"),
            runner=_req(r, "runner"),
        )

    def participant(r: dict[str, str]) -> Fixture:
        sport_id = _int(r, "sport_id")
        if sport_id not in PARTICIPANT_SPORTS:
            raise SkipRow(f"unknown participant sport_id {sport_id}")
        return ParticipantFixture(
            fixture_id=_int(r, "fixture_id"),
            sport_id=sport_id,
            sport=PARTICIPANT_SPORTS[sport_id],
            start_time=_datetime(r, "event_start_time"),
            home=_req(r, "participant_1"),
            away=_req(r, "participant_2"),
        )

    fixtures: dict[int, Fixture] = _load(
        source_dir / "individual_fixtures.csv", report, individual, lambda f: f.fixture_id
    )
    _load(
        source_dir / "participant_fixtures.csv",
        report,
        participant,
        lambda f: f.fixture_id,
        existing=fixtures,
    )

    def selection(r: dict[str, str]) -> Selection:
        fixture_id = _int(r, "fixture_id")
        market_id = _int(r, "market_id")
        fixture = fixtures.get(fixture_id)
        if fixture is None:
            raise SkipRow(f"unknown fixture_id {fixture_id}")
        if market_id not in markets:
            raise SkipRow(f"unknown market_id {market_id}")
        rule = RULES.get(market_id)
        if rule is None:
            raise SkipRow(f"market {market_id} has no settlement rule")
        if rule.kind != fixture.kind:
            raise SkipRow(f"market {market_id} does not fit a {fixture.kind} fixture")
        name = _req(r, "selection")
        if name not in rule.selections:
            raise SkipRow(f"invalid selection {name!r} for market {market_id}")
        raw_value = (r.get("value") or "").strip()
        line, score = _parse_value(rule.value_kind, raw_value)
        return Selection(
            selection_id=_req(r, "selection_id"),
            fixture_id=fixture_id,
            market_id=market_id,
            selection=name,
            raw_value=raw_value,
            line=line,
            score=score,
            bottom_price=_decimal(r, "bottom_price"),
        )

    selections = _load(
        source_dir / "model_selections.csv", report, selection, lambda s: s.selection_id
    )

    def bet(r: dict[str, str]) -> Bet:
        sel_id = _req(r, "selection_id")
        sel = selections.get(sel_id)
        if sel is None:
            raise SkipRow(f"unknown selection_id {sel_id}")
        trader_id = _req(r, "trader_id")
        if trader_id not in traders:
            raise SkipRow(f"unknown trader_id {trader_id}")
        copied = (
            _int(r, "fixture_id"),
            _int(r, "market_id"),
            _req(r, "selection"),
            (r.get("value") or "").strip(),
        )
        if copied != (sel.fixture_id, sel.market_id, sel.selection, sel.raw_value):
            raise SkipRow(f"bet fields disagree with selection {sel_id}")
        stake = _decimal(r, "stake_size")
        if stake <= 0:
            raise SkipRow(f"stake must be positive, got {stake}")
        price = _decimal(r, "price")
        if price <= 1:
            raise SkipRow(f"price must be greater than 1, got {price}")
        bet_id = _int(r, "")
        stake_pence = stake_to_pence(stake)
        if stake_pence != stake * 100:
            message = f"bet {bet_id}: sub-penny stake {stake} rounded to {stake_pence}p"
            report.warnings.append(message)
            logger.warning(message)
        return Bet(
            bet_id=bet_id,
            selection_id=sel_id,
            fixture_id=sel.fixture_id,
            market_id=sel.market_id,
            trader_id=trader_id,
            bet_time=_datetime(r, "bet_time"),
            stake_pence=stake_pence,
            price=price,
        )

    bets = _load(source_dir / "bets_placed.csv", report, bet, lambda b: b.bet_id)

    catalog = Catalog.build(traders, markets, fixtures, selections, bets)
    logger.info("loaded source data: %s, %d rows skipped", report.loaded, len(report.skipped))
    return catalog, report


def _parse_value(kind: str, raw: str) -> tuple[Decimal | None, tuple[int, int] | None]:
    if kind == "none":
        if raw:
            raise SkipRow(f"unexpected value {raw!r}")
        return None, None
    if not raw:
        raise SkipRow("missing value")
    try:
        if kind == "line":
            line = Decimal(raw)
            if not line.is_finite():
                raise ValueError
            return line, None
        return None, parse_score(raw)
    except (ValueError, InvalidOperation):
        raise SkipRow(f"invalid {kind} value {raw!r}") from None
