# Backend Plan — Runshop Bet Resolution

Builds on [SPEC.md](SPEC.md). Stack: Python 3.12, FastAPI, Pydantic v2, uv (`pyproject.toml`), pytest.

## Decisions (from Q&A)
| Topic | Decision |
|---|---|
| Tooling | `uv` + `pyproject.toml`, Python 3.12 |
| Money | **Integer pence** (`stake_pence`, `pnl_pence`). Price (odds) is a `Decimal` |
| Rounding | P&L rounded **half-up** to the nearest penny |
| API money | Integer pence; the frontend formats it |
| Loading | Source CSVs parsed **once at startup** into memory |
| Bad source rows | **Skip and log**; the server still starts |
| Layout | Code under `backend/`. Source CSVs **read in place** at the project root (never moved). Outputs go to `backend/data/output/` |
| Result payload | **Typed per fixture kind** (Pydantic discriminated union) |

---

## 1. Folder structure
```
backend/
├── pyproject.toml
├── README.md
├── data/
│   └── output/            # fixture_results.csv, bet_resolutions.csv, resolution_history.csv
├── app/
│   ├── main.py            # create_app(): lifespan loads data, mounts routers, CORS
│   ├── config.py          # Settings: SOURCE_DIR (env BET_SOURCE_DIR, default: project root, ../),
│   │                      #           OUTPUT_DIR (env BET_OUTPUT_DIR, default: backend/data/output), CORS origins
│   ├── domain/
│   │   ├── enums.py       # FixtureKind, Outcome, RacePosition, FirstToScore, MarketId, Sport
│   │   ├── models.py      # Trader, Market, IndividualFixture, ParticipantFixture, Selection, Bet
│   │   ├── results.py     # ParticipantResult, IndividualResult (input payloads)
│   │   ├── requirements.py# which inputs a fixture needs, from its markets
│   │   ├── settlement.py  # pure settle functions + registry by market_id
│   │   └── pnl.py         # bet P&L + cumulative series
│   ├── loaders/
│   │   └── csv_loader.py  # parse + validate source CSVs → Catalog + LoadReport
│   ├── repository/
│   │   └── output_store.py# read/write the 3 output CSVs (atomic, locked)
│   ├── services/
│   │   ├── resolution_service.py  # resolve / clear a fixture
│   │   └── query_service.py       # fixture summaries, bet filtering, trader P&L
│   └── api/
│       ├── deps.py        # dependency injection of services
│       ├── schemas.py     # response DTOs
│       └── routes/        # fixtures.py, bets.py, traders.py, meta.py
└── tests/
    ├── unit/              # settlement, pnl, requirements, loader
    ├── integration/       # API via TestClient on a temp data dir
    └── fixtures/          # small hand-made CSV sets
```
Dependencies point one way: `api → services → domain + repository + loaders`. `domain` has no I/O and imports nothing from the app.

---

## 2. Loader (`loaders/csv_loader.py`)
`load_catalog(source_dir) -> (Catalog, LoadReport)`

Load order, with each step depending on the ones before it:
1. `traders.csv` → `Trader(trader_id, name)`
2. `markets.csv` → `Market(market_id:int, name)`
3. `individual_fixtures.csv` / `participant_fixtures.csv` → fixtures keyed by `fixture_id`
4. `model_selections.csv` → `Selection`
5. `bets_placed.csv` → `Bet` (the unnamed index column becomes `bet_id`)

Parsing rules:
| Field | Rule |
|---|---|
| Unnamed first column | Ignored, except in bets, where it becomes `bet_id:int` |
| Datetimes | Two formats in the data (`2023-05-28T13:00:00Z`, `2023-05-25 15:27:00+00:00`), both parsed to tz-aware UTC |
| `stake_size` | `Decimal` → pence: `(stake × 100).quantize(Decimal("1"), ROUND_HALF_UP)`, then `int`. Never a bare `int()`, which truncates. A sub-penny stake is logged as a warning. The current data has none: all 800 stakes are whole pounds |
| `price`, `bottom_price` | `Decimal` |
| `value` | Empty → `None`. Line markets → `Decimal`. Correct score → `(home, away)` parsed from `"4-1"` |

Skip-and-log rules (each skipped row is logged with its row number and reason):
- Missing or unparseable required field, duplicate primary key (later row skipped).
- Selection whose `fixture_id` or `market_id` is unknown. Fixture ID present in both fixture files.
- Bet whose `selection_id` or `trader_id` is unknown, `stake ≤ 0`, or `price ≤ 1`.
- Bet whose copied fixture/market/selection/value fields disagree with its selection.
- Selection whose market doesn't fit its fixture kind (e.g. Win on a participant fixture), or whose market has no settlement rule.

`LoadReport` holds the loaded count per entity and the list of skipped rows. It's logged at startup and exposed at `GET /meta/load-report`.
On the current data it should report 0 skipped rows.

`Catalog` is an immutable in-memory container with indexes: `fixtures_by_id`, `selections_by_fixture`, `bets_by_selection`,
`bets_by_fixture`, `bets_by_trader`.

---

## 3. Domain

### Input payloads (`domain/results.py`)
```python
class ParticipantResult(BaseModel):
    kind: Literal["participant"]
    home_score: NonNegInt | None = None
    away_score: NonNegInt | None = None      # both or neither
    total_cards: NonNegInt | None = None
    total_corners: NonNegInt | None = None
    first_to_score: FirstToScore | None = None   # HOME | AWAY | NONE
    runs_20_inns1: NonNegInt | None = None
    runs_20_inns2: NonNegInt | None = None

class IndividualResult(BaseModel):
    kind: Literal["individual"]
    position: RacePosition                     # WON | PLACED | UNPLACED

FixtureResultInput = Annotated[ParticipantResult | IndividualResult, Field(discriminator="kind")]
```
Every participant field is optional so that partial resolution works. At least one field must be set.

**PUT is a full replacement.** The payload is the fixture's complete set of known inputs. A field that is `null` or left out
means "not known", so its bets go back to pending, even if that field was filled before. Clearing one field in the form
therefore un-settles that market. The frontend sends explicit `null`s for blanked fields so the history row shows `4 → null`.
Validation against the fixture:
- `kind` must match the fixture (422).
- A field the fixture doesn't need (e.g. corners on a fixture with no corners market) is rejected (422).
- First to score and 0-0 must agree **both ways** (only checked when both are set), otherwise 422:
  `first_to_score = NONE` needs a 0-0 score, and a 0-0 score needs `first_to_score = NONE`.

### Required inputs (`domain/requirements.py`)
`required_inputs(fixture, selections) -> set[InputField]`, mapped from market IDs:
11/12/13 → score · 14 → total_cards · 15 → total_corners · 16 → first_to_score · 25 → runs_20_inns1 · 29 → runs_20_inns2 · 1/2/5 → position.
The frontend uses this list to build the dynamic form.

### Settlement (`domain/settlement.py`)
Pure functions: `settle(selection, result) -> Outcome | None`. `None` means the needed input is missing, so the bet stays pending.
They're registered in a dict keyed by `market_id`:

| market_id | Function | Rule |
|---|---|---|
| 11 | `match_odds` | Home: h>a · Draw: h=a · Away: a>h (cricket draws allowed) |
| 12 | `correct_score` | `(h, a) == selection.value` |
| 13 | `line(total=h+a)` | Over: total > line · Under: total < line |
| 14, 15 | `line(total=cards / corners)` | same |
| 16 | `first_to_score` | HOME↔Home, AWAY↔Away, NONE↔Draw |
| 25, 29 | `line(total=runs_inns1 / runs_inns2)` | same |
| 1, 5 | `race_win` | WON only (Each Way = Win, see SPEC §7) |
| 2 | `race_place` | WON or PLACED |

A line exactly equal to the total can't happen (every line ends in .5). It's still handled explicitly: a tie raises an error rather than settling silently.

### P&L (`domain/pnl.py`)
```python
def bet_pnl_pence(stake_pence: int, price: Decimal, outcome: Outcome) -> int:
    if outcome is Outcome.LOST: return -stake_pence
    return int((stake_pence * (price - 1)).quantize(Decimal("1"), ROUND_HALF_UP))
```
Cumulative: each trader's settled bets, sorted by `(bet_time, bet_id)`, with a running sum.

---

## 4. Persistence (`repository/output_store.py`)
| File | Columns | Role |
|---|---|---|
| `fixture_results.csv` | fixture_id, kind, inputs_json, operator_name, updated_at | **Source of truth** for results |
| `bet_resolutions.csv` | bet_id, fixture_id, outcome, pnl_pence, resolved_at | Derived from results (regenerated per fixture) |
| `resolution_history.csv` | id, fixture_id, action (RESOLVE/UPDATE/CLEAR), old_inputs_json, new_inputs_json, operator_name, changed_at | Append-only |

- Writes go to a temp file, then `os.replace` (atomic per file). A single `threading.Lock` makes each resolve/clear one critical section.
- On startup, `bet_resolutions.csv` is **rebuilt from `fixture_results.csv`**. This heals any mismatch between the files after a crash.
- Concurrency: last write wins (SPEC §9).

---

## 5. Services
**`ResolutionService`**
- `resolve(fixture_id, payload, operator_name)`:
  404 if the fixture is unknown → validate (§3) → settle every bet on the fixture → replace that fixture's rows in `bet_resolutions` →
  upsert `fixture_results` → append history (RESOLVE if new, UPDATE if changed; nothing if the inputs are identical) → return the fixture detail.
- `clear(fixture_id, operator_name)`: removes the result and its bet rows, appends CLEAR. 404 if there's no result.

**`QueryService`**
- `fixture_summaries(sport?, status?, q?)`: status is `no_bets | pending | partial | resolved`, sorted by start time.
- `fixture_detail(id)`, `bets(filters)`, `trader_pnl(trader_id?)`, `history(fixture_id)`.

---

## 6. API endpoints
| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/fixtures` | `?sport=&status=&q=` | `[FixtureSummary]`: id, kind, sport, display_name, start_time, bet_count, settled_count, status |
| GET | `/fixtures/{id}` | – | `FixtureDetail`: summary + `required_inputs`, `current_result`, selections (each with `input_field`, bet_count and won/lost/pending), bets |
| PUT | `/fixtures/{id}/result` | `{operator_name, result: FixtureResultInput}` | `FixtureDetail` · 404 / 422 |
| DELETE | `/fixtures/{id}/result` | `{operator_name}` | `FixtureDetail` · 404 if no result |
| GET | `/fixtures/{id}/history` | – | `[HistoryEntry]` |
| GET | `/bets` | `?trader_id=&fixture_id=&market_id=&status=` | `[BetRow]`: bet_id, trader_name, fixture name, market, selection, value, stake_pence, price, bet_time, status, outcome, pnl_pence |
| GET | `/traders` | – | `[Trader]` (for filter dropdowns) |
| GET | `/markets` | – | `[Market]` (for filter dropdowns) |
| GET | `/traders/pnl` | – | `[TraderPnl]`: trader, total_pnl_pence, settled/pending counts, `series: [{bet_id, bet_time, pnl_pence, cumulative_pnl_pence}]` |
| GET | `/traders/{id}/pnl` | – | `TraderPnl` |
| GET | `/meta/load-report` | – | `LoadReport` |

Wire types: money is always an integer in pence. **Prices (`price`, `bottom_price`) are serialised as JSON strings** (e.g. `"1.98"`), never as JSON numbers, so no float drift.
In `schemas.py` this is a `Decimal` field with `PlainSerializer(str, return_type=str)`, and an API test checks the type.

The 800 bets are returned without pagination. CORS allows the Vite dev origin (`http://localhost:5173`).
FastAPI's automatic docs at `/docs` act as the API reference.

---

## 7. Tests (pytest)
- **unit/test_settlement.py**: every market × selection. Boundaries: 0-0, h=a, totals just either side of .5, NONE↔Draw, cricket draw, PLACED vs Win/Place/EW, missing input → None.
- **unit/test_pnl.py**: won/lost, half-up rounding of a fractional penny, cumulative ordering by bet_time with mixed Won/Lost.
- **unit/test_loader.py**: small CSVs containing each bad-row case → skipped and reported; both datetime formats; stake → pence, including half-up rounding (`4.805` → `481`).
- **unit/test_requirements.py**: the required inputs for a sample of real fixtures (e.g. 5972107, 3642596).
- **integration/test_api.py** (TestClient on a temp copy of the data): resolve → bets settled; partial → some pending;
  prices come back as JSON strings; update → history UPDATE; re-submit with a field set to null → that market's bets back to pending;
  first-to-score/0-0 interlock rejected in both directions; identical re-submit → no history row; clear → pending; 422 cases; trader P&L totals equal the sum of the bet P&L;
  restart rebuilds bet_resolutions.

Run: `cd backend && uv sync && uv run pytest`. Start the server: `uv run uvicorn app.main:app --reload`.

---

## 8. Build order
1. Scaffold (`pyproject.toml`, structure). Source CSVs stay where they are.
2. Domain enums/models + loader + loader tests.
3. Settlement + P&L + requirements, with unit tests.
4. Output store + services.
5. API routes + integration tests.
6. README (run instructions, settlement assumptions, limitations).

## 9. Defaults chosen in this plan (veto any)
- `GET /traders`, `GET /markets` and `GET /meta/load-report` aren't in SPEC.md. Traders and markets are added for the bet filters, the load report for the "skip and log" decision.
- Inputs a fixture doesn't need are rejected (422) rather than ignored.
- First to score and 0-0 are checked both ways: NONE needs 0-0, and 0-0 needs NONE (422 otherwise).
- PUT replaces the full result: a field that is `null` or left out goes back to "not known", and its bets return to pending.
- Each selection in `FixtureDetail` carries its `input_field`, so the UI can show which bets a blanked field un-settles.
- Re-submitting identical inputs writes no history row.
- `bet_resolutions.csv` is rebuilt from `fixture_results.csv` on startup.
- No pagination on `/bets`.
- The source CSVs are **read in place** from the project root (`BET_SOURCE_DIR`). They are never moved or copied, and the loader only reads them.
