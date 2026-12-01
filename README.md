# Runshop Bet Resolution

An internal tool for the operations team. Operators enter the **real-world result of each fixture**. The system then settles
every bet on that fixture as **Won** or **Lost** and works out its P&L, so the job takes about 30 result entries instead of 800 bet-by-bet clicks.

- **Backend:** Python 3.12 + FastAPI. Reads the source CSVs and writes results, settlements and an audit history to new CSVs.
- **Frontend:** React + TypeScript + Material-UI. Fixtures queue with a result drawer, a bets table, and a trader P&L chart.

Design documents: [SPEC.md](SPEC.md) (requirements and settlement rules), [BACKEND_PLAN.md](BACKEND_PLAN.md), [FRONTEND_PLAN.md](FRONTEND_PLAN.md).
Each part has its own README with more detail: [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md).

## Setup and run

**Prerequisites:** [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 if needed) and Node.js 20.19+ or 22.12+ with npm.

If you received this project as a git bundle, clone it first:

```bash
git clone runshop-bet-resolution.bundle runshop-bet-resolution
cd runshop-bet-resolution
```

Then start both parts in two terminals:

```bash
# Terminal 1: API on http://localhost:8000 (interactive API docs at /docs)
cd backend
uv sync
uv run uvicorn app.main:app --reload

# Terminal 2: app on http://localhost:5173
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and type your name in the **Operator** box in the top bar. Every saved or cleared result is recorded under that name.

The source CSVs at the project root are only read, never modified. Output goes to `backend/data/output/`:

| File | Content |
|---|---|
| `fixture_results.csv` | Latest inputs per fixture, with operator name and timestamp |
| `bet_resolutions.csv` | Outcome and P&L for every settled bet |
| `resolution_history.csv` | Append-only audit trail: every resolve, update and clear, with old and new inputs |

To start again from scratch, stop the API and delete the files in `backend/data/output/`.

| Setting | Default | Where |
|---|---|---|
| `BET_SOURCE_DIR` | project root | backend: where the source CSVs are read from |
| `BET_OUTPUT_DIR` | `backend/data/output` | backend: where the output CSVs are written |
| `BET_CORS_ORIGINS` | `http://localhost:5173` | backend: allowed frontend origins |
| `VITE_API_URL` | `http://localhost:8000` | frontend: API base URL (see `frontend/.env.example`) |

## Using it

1. **Fixtures:** the queue is grouped by sport (Football, Cricket, Horse racing) and sorted by start time.
   Each fixture shows a status: Pending, Partial, Resolved, or No bets (greyed out).
2. Click a fixture to open its **result drawer**. The form shows only the inputs that fixture's bets need.
   For example, a football match with only Match Odds bets asks for the score alone; a race asks whether the runner Won, Placed or was Unplaced.
3. **Save result** settles every bet it can. Inputs left blank keep their markets' bets Pending, so a fixture can be resolved in stages.
   A saved result can be edited (the bets are re-settled) or cleared (the bets go back to Pending). The drawer shows the full history of changes.
4. **Bets** lists all 800 bets with their outcome and P&L, filterable by trader, fixture, market and status.
5. **Trader P&L** shows each trader's total and a cumulative P&L chart over time.

## Settlement assumptions

The brief requires every bet to be **binary** (Won or Lost). Where real-world settlement is not binary, or the data leaves a gap, these rules apply:

| Market | Operator enters | Bet wins when |
|---|---|---|
| Match Odds | Final score | Home: home > away · Draw: equal · Away: away > home |
| Correct score | Final score | The score matches the selection exactly (e.g. `4-1`) |
| Total goals | Final score (total is home + away) | Over: total > line · Under: total < line |
| Total cards / Total corners | A whole number | Over / Under against the line |
| First team to score | Home / Away / No goal | The selection matches. **"No goal" settles the `Draw` selection** |
| Runs at 20 overs, 1st / 2nd innings | Runs | Over / Under against the line |
| Win | Won / Placed / Unplaced | Won |
| Place | Won / Placed / Unplaced | Won or Placed |
| **Each Way** | Won / Placed / Unplaced | **Won only** (see below) |

- **Each Way is settled as Win only.** A real Each Way bet is two half-stakes, one on Win and one on Place, so a placed runner would return part of the stake.
  That isn't binary, so this tool settles an Each Way bet as Won only when the runner finishes 1st.
- **Places are fixed at the top 3.** "Placed" means 2nd or 3rd. The data holds no place terms, so the operator just picks Won, Placed or Unplaced.
- **"No goal" and the score must agree.** "No goal" as first to score requires a 0-0 score, and a 0-0 score requires "No goal".
  The form and the API both reject a mismatch.
- **Cricket draws are allowed.** Equal scores settle Match Odds as a Draw, so Home and Away bets lose.
- **No line bet can tie.** Every line in the data ends in `.5`. If a total ever did equal a line, the result is rejected instead of being settled silently.
- **P&L is a standard back bet.** Won: `stake × (price − 1)`. Lost: `−stake`. Money is held in whole pence and rounded half-up to the penny.
- **Blank means "not known yet".** Each save replaces the fixture's inputs in full. Blanking a field that was filled sends that market's bets back to Pending,
  and the form asks for confirmation first.

## Tests

Both suites require **100% coverage** of statements/lines and branches, and fail below it.

```bash
cd backend && uv run pytest     # 174 tests (pytest + FastAPI TestClient)
cd frontend && npm test         # 100 tests (Vitest + React Testing Library + MSW)
```

**Backend.** Unit tests cover every settlement rule, market by market and selection by selection, including the boundaries:
0-0, a draw, totals just either side of `.5`, "No goal" vs Draw, a cricket draw, and Placed against Win, Place and Each Way.
They also cover P&L maths and rounding, cumulative P&L ordered by bet time, and the CSV loader, including every kind of bad row.
Integration tests drive the API over the **real CSVs**. They cover partial results, re-resolving, a field blanked back to Pending, clearing,
the audit history, 404 and 422 errors, trader totals equal to the sum of their bets, and the server rebuilding settlements after a restart.

**Frontend.** The API is mocked at the network level, so the real data-fetching, routing and form code runs in every test.
The tests check that each fixture type shows only its own fields and that the form sends the exact payload, with blanks sent as `null`.
They also cover the confirmation dialogs (cancelling sends nothing), server errors shown on the right field, and filters sent as query params.
Another test checks that prices are displayed exactly as the API sends them (`2.10`, never `2.1`), and one fails if any code converts a price to a floating-point number.

Each part's README has a table of what every test file covers and why.

## Limitations

- **No authentication.** Operators identify themselves by typing their name (out of scope by decision).
- **Last write wins.** If two operators edit the same fixture at the same time, the later save wins. Writes are atomic and serialised within one server process,
  but there is no locking across processes or optimistic versioning.
- **The source data is loaded once at startup.** Changes to the source CSVs need an API restart.
- **CSV storage** suits a demo of this size; a real deployment would use a database.
