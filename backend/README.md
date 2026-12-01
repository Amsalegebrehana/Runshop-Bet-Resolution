# Bet Resolution — Backend

FastAPI service that settles bets from per-fixture results. Design: [../SPEC.md](../SPEC.md), [../BACKEND_PLAN.md](../BACKEND_PLAN.md).

## Run

Requires [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 if needed).

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload     # http://localhost:8000, API docs at /docs
uv run pytest                            # tests + coverage (fails below 100% line+branch)
uv run pytest --no-cov tests/unit        # a subset, without the coverage gate
```

| Env var | Default | Purpose |
|---|---|---|
| `BET_SOURCE_DIR` | project root | Source CSVs, read in place and never written |
| `BET_OUTPUT_DIR` | `backend/data/output` | `fixture_results.csv`, `bet_resolutions.csv`, `resolution_history.csv` |
| `BET_CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed origins |

## Layout

```
app/
  domain/      pure logic, no I/O: enums, models, result payloads, settlement rules, required inputs, P&L
  loaders/     source CSVs -> in-memory Catalog (+ LoadReport of skipped rows)
  repository/  output CSVs, atomic writes (temp file + os.replace)
  services/    ResolutionService (resolve / clear), QueryService (read views)
  api/         schemas, dependencies, routes
  main.py      create_app() factory; `app` for uvicorn
```

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/fixtures?sport=&status=&q=` | Sorted by start time. Status: `no_bets` / `pending` / `partial` / `resolved` |
| GET | `/fixtures/{id}` | Summary, `required_inputs`, `current_result`, selections (with `input_field` and won/lost/pending counts), bets |
| PUT | `/fixtures/{id}/result` | `{operator_name, result}`. **Full replacement**: a missing/`null` field is "not known", its bets go back to pending |
| DELETE | `/fixtures/{id}/result` | `{operator_name}`. All bets back to pending; logged as CLEAR |
| GET | `/fixtures/{id}/history` | Audit rows: RESOLVE / UPDATE / CLEAR with old and new inputs |
| GET | `/bets?trader_id=&fixture_id=&market_id=&status=` | All 800 bets, unpaginated |
| GET | `/traders`, `/markets` | For filter dropdowns |
| GET | `/traders/pnl`, `/traders/{id}/pnl` | Totals and cumulative series ordered by `(bet_time, bet_id)` |
| GET | `/meta/load-report` | Rows loaded/skipped at startup |

Result payloads (discriminated on `kind`):

```json
{"kind": "participant", "home_score": 2, "away_score": 1, "first_to_score": "HOME",
 "total_cards": 3, "total_corners": 7, "runs_20_inns1": null, "runs_20_inns2": null}
{"kind": "individual", "position": "WON"}          // WON | PLACED | UNPLACED
```

Money is integer **pence**. Prices (`price`, `bottom_price`) are JSON **strings** (`"1.98"`) to avoid float drift.

Errors: `404` unknown fixture/trader, or clearing a fixture with no result. `422` malformed payload, an input the fixture
doesn't take, a kind mismatch, or first-to-score and score disagreeing.

## Settlement assumptions

- **Each Way** is settled as **Win only** (won on 1st place, lost otherwise). A real Each Way bet is two half-stakes
  (Win + Place); this simplification keeps every bet binary, as the brief requires.
- **Places paid are fixed at top 3**: `PLACED` means 2nd or 3rd. Place bets win on `WON` or `PLACED`.
- **First team to score = NONE** settles the `Draw` selection. NONE requires a 0-0 score and a 0-0 score requires NONE (checked when both are entered).
- **Cricket draws are allowed**: equal scores settle Match Odds as Draw.
- **Total goals** is derived from the score (home + away); it isn't a separate input.
- Every line in the data ends in `.5`. If a total ever equals a line, the request is rejected (422) rather than settled silently.
- P&L is a standard back bet: won → `stake × (price − 1)`, rounded half-up to the penny; lost → `−stake`.
- Stakes are converted to pence half-up; a sub-penny stake is reported as a warning (none in the current data).

## Persistence

- `fixture_results.csv` is the source of truth. On startup `bet_resolutions.csv` is **rebuilt** from it, which heals any
  mismatch after a crash. A stored result that no longer fits its fixture is dropped and logged.
- `resolution_history.csv` is append-only. Re-submitting identical inputs writes nothing.
- Bad source rows are skipped and logged (see `/meta/load-report`); the server still starts. The current data loads with 0 skipped.

## Tests

`uv run pytest` runs 174 tests and enforces **100% line and branch coverage** (`--cov-fail-under=100`).

| Group | Why it exists |
|---|---|
| `unit/test_settlement.py` | Every market × selection, plus the boundaries: 0-0, h=a, either side of `.5`, NONE↔Draw, cricket draw, PLACED vs Win/Place/EW, missing input → pending |
| `unit/test_pnl.py` | P&L maths, half-up rounding, cumulative ordering with mixed Won/Lost |
| `unit/test_results.py`, `unit/test_requirements.py` | Payload validation and which inputs each real fixture needs |
| `unit/test_loader.py` | Real data loads clean; each bad-row case is skipped with a reason; both datetime formats; stake → pence |
| `unit/test_output_store.py` | CSV round trip per file; failed writes leave the old file and no temp file |
| `integration/test_services.py` | Fixture statuses, filters, trader P&L, startup rebuild and dropping stale results, state untouched on error |
| `integration/test_api.py` | End to end over the real CSVs: resolve, partial, null-field un-settle, identical re-submit, clear, history, 404/422 cases, P&L totals = sum of bet P&L, restart |

## Limitations

- Concurrency is **last write wins**: one in-process lock serialises writes; there's no cross-process locking or optimistic versioning.
- No authentication; the operator name is self-declared.
- Source data is loaded once at startup; edits to the source CSVs need a restart.
