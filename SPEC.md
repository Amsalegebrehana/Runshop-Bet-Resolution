# SPEC — Runshop Bet Resolution Tool

## 1. Goal
An internal web tool for the operations team. Operators enter **real-world results per fixture**, and the system
settles every bet on that fixture as **Won** or **Lost** (binary, per the brief) and works out its P&L.
The goal is 30 result entries instead of 800 bet-by-bet clicks.

## 2. Scope
In scope:
- Resolve bets by entering fixture results (auto-resolve).
- Partial resolution: settle the markets whose inputs are known and leave the rest pending.
- Correct a result after the fact (re-resolve), with an audit history.
- Bet-level P&L, stored and shown.
- Cumulative trader P&L view: each trader's running P&L over time (extra credit 2).
- Tests: backend (pytest) and UI (Vitest + React Testing Library), with the reasoning behind them and run instructions.
- A README with setup and run instructions, plus a "Settlement assumptions" section (e.g. Each Way, see §7). Submitted as a git bundle.

Out of scope (decided):
- Extra efficiency features beyond per-fixture auto-resolve.
- Authentication.

## 3. Tech stack
| Layer | Choice |
|---|---|
| Frontend | React + TypeScript + Material-UI |
| Backend | Python + FastAPI |
| Storage | CSV files (source CSVs read-only; new output CSVs) |
| Tests | pytest + FastAPI TestClient; Vitest + React Testing Library |

## 4. Source data (read-only)
`traders.csv` (8), `markets.csv` (17), `individual_fixtures.csv` (18), `participant_fixtures.csv` (15),
`model_selections.csv` (67), `bets_placed.csv` (800). The first unnamed column in traders/markets/selections/bets is a row index.
In bets it serves as `bet_id`.

Verified facts:
- Every bet maps to a valid selection and trader. The bet's fixture/market/selection/value fields match its selection exactly.
- Every line value ends in `.5`, so no line bet can tie.
- Neither bets nor selections hold any outcome data, place terms or finishing positions.
- 30 fixtures have bets (15 participant, 15 individual). 3 individual fixtures have none.

## 5. Domain glossary
- **Fixture**: a sporting event. *Participant* = Home (participant_1) vs Away (participant_2).
  *Individual* = **one runner in one race**. `event_name` + `event_number` (race number at the meeting) identify the race.
- **Model selection**: a model's recommended outcome on a fixture/market, with `value` (a line such as 3.5 or a score such as "4-1")
  and `bottom_price` (the minimum acceptable odds).
- **Bet**: money placed on a selection: `stake_size`, `price` (decimal odds), `trader_id`, `bet_time`.

## 6. ER diagram
```mermaid
erDiagram
    TRADER ||--o{ BET : places
    MARKET ||--o{ MODEL_SELECTION : "type of"
    FIXTURE ||--o{ MODEL_SELECTION : has
    MODEL_SELECTION ||--o{ BET : "bet on by"
    FIXTURE ||--o| INDIVIDUAL_FIXTURE : "is-a"
    FIXTURE ||--o| PARTICIPANT_FIXTURE : "is-a"
    FIXTURE ||--o| FIXTURE_RESULT : "result (new)"
    FIXTURE_RESULT ||--o{ RESOLUTION_HISTORY : "audit (new)"
    BET ||--o| BET_RESOLUTION : "settled as (new)"

    TRADER { uuid trader_id PK
             string trader_name }
    MARKET { int market_id PK
             string market_name }
    FIXTURE { int fixture_id PK
              int sport_id
              datetime event_start_time }
    INDIVIDUAL_FIXTURE { int fixture_id PK
                         string event_name
                         int event_number
                         string runner }
    PARTICIPANT_FIXTURE { int fixture_id PK
                          string participant_1
                          string participant_2 }
    MODEL_SELECTION { uuid selection_id PK
                      int fixture_id FK
                      int market_id FK
                      string selection
                      string value
                      decimal bottom_price }
    BET { int bet_id PK
          uuid selection_id FK
          uuid trader_id FK
          datetime bet_time
          decimal stake_size
          decimal price }
    FIXTURE_RESULT { int fixture_id PK
                     string inputs_json
                     string operator_name
                     datetime updated_at }
    RESOLUTION_HISTORY { int id PK
                         int fixture_id FK
                         string old_inputs_json
                         string new_inputs_json
                         string operator_name
                         datetime changed_at }
    BET_RESOLUTION { int bet_id PK
                     enum outcome "WON|LOST"
                     decimal pnl
                     datetime resolved_at }
```
Fixture subtypes are **exclusive**: each fixture is either individual or participant, never both.
In the source data they are two separate CSVs with no overlapping `fixture_id`.

## 7. Operator inputs and settlement rules

### Participant fixtures (football 10001, cricket 10004)
| Market (id) | Operator enters | Won when |
|---|---|---|
| Match Odds (11) | Final score: home, away | Home: h>a. Draw: h=a. Away: a>h |
| Correct score (12) | (same final score) | `"{h}-{a}" == value` |
| Total goals (13) | (derived: h+a) | Over: total > value. Under: total < value |
| Total cards (14) | Whole number | Over/Under vs value |
| Total corners (15) | Whole number | Over/Under vs value |
| First team to score (16) | Home / Away / None | Selection matches. **None settles "Draw"** |
| Total runs 20th over 1st inns (25) | Runs at 20 overs, innings 1 | Over/Under vs value |
| Total runs 20th over 2nd inns (29) | Runs at 20 overs, innings 2 | Over/Under vs value |

The form shows only the inputs needed by markets that have selections on that fixture.
Markets 22–24 and 26–28 exist in markets.csv but have no selections.

### Individual fixtures (horse racing)
Operator input per runner: **Won / Placed / Unplaced**. Places paid are **fixed at top 3**, so "Placed" means 2nd or 3rd.

| Market (id) | Won when |
|---|---|
| Win (1) | Won |
| Place (2) | Won or Placed |
| Each Way (5) | **Won only** (binary, same as Win) |

**Assumption (stated in the README):** a real Each Way bet is two half-stakes (Win + Place).
Settling it as Won only on a 1st place is a simplification that keeps every result binary, as the brief requires.

### Per-fixture input checklist (from the data)
| Fixture | Sport | Markets with bets | Inputs shown |
|---|---|---|---|
| 1024457 Sheffield Utd v Stoke | Football | Match Odds | Score |
| 1714646 Boca Juniors v River Plate | Football | Match Odds | Score |
| 2005981 Sheffield Utd v Millwall | Football | Match Odds, Correct score | Score |
| 8287123 Derby County v Wolves | Football | Match Odds, Correct score, Total goals | Score |
| 2820385 Bayern v Dortmund | Football | Match Odds, Total goals, Total cards, Total corners | Score, cards, corners |
| 6118900 Barcelona v Real Madrid | Football | Match Odds, Correct score, Total goals, Total cards | Score, cards |
| 5972107 Fulham v Tottenham | Football | Match Odds, Correct score, First to score, Total cards, Total corners | Score, first to score, cards, corners |
| 4650557 Nottm Forest v Sheffield Utd | Football | Match Odds, First to score, Total cards | Score, first to score, cards |
| 4754159 Brighton v Brentford | Football | Match Odds, Total corners | Score, corners |
| 7207152 Sheffield Utd v Everton | Football | First to score, Total goals | Score, first to score |
| 4436505 Yorkshire v Surrey | Cricket | Match Odds | Score |
| 2663119 Nottm Forest v Crystal Palace | Cricket | Match Odds, Runs 20th over inns 1 | Score, runs inns 1 |
| 3642596 Middlesbrough v QPR | Cricket | Match Odds, Runs 20th over inns 1 & 2 | Score, runs inns 1, runs inns 2 |
| 4180904 Stoke v Middlesbrough | Cricket | Match Odds, Runs 20th over inns 1 & 2 | Score, runs inns 1, runs inns 2 |
| 5555617 Nottm Forest v Crystal Palace | Cricket | Match Odds, Runs 20th over inns 1 & 2 | Score, runs inns 1, runs inns 2 |
| 15 individual fixtures | Horse racing | Win (all), Place (2718302, 2836661, 7717606), Each Way (7888437) | Won / Placed / Unplaced |

## 8. P&L
Standard back bet: **Won → stake × (price − 1). Lost → −stake.** Stored per bet and shown in the UI.

Cumulative: each trader's bets ordered by `bet_time`, with a running sum of P&L. Served by the API and charted in the UI.

## 9. Persistence (CSV, originals untouched)
| File | Content |
|---|---|
| `fixture_results.csv` | Latest entered inputs per fixture + operator name + timestamp |
| `bet_resolutions.csv` | bet_id, outcome, pnl, resolved_at (only for settled bets) |
| `resolution_history.csv` | Append-only audit: fixture, old inputs, new inputs, operator, timestamp |

Re-resolve: editing a fixture's result re-settles all its bets, overwrites their rows in `bet_resolutions.csv`
and appends a row to `resolution_history.csv`.
Partial: bets whose market input is still blank stay pending (no row).

Concurrency: if two operators edit the same fixture, the last write wins. This is acceptable for a demo and is listed as a limitation in the README.

## 10. Operator identity
No login. The operator selects or types their name, and it is written to the result and the history rows.

## 11. Backend (FastAPI): components
- `loaders`: read and validate the source CSVs into typed models (Pydantic).
- `settlement`: one pure function per market type, `(selection, inputs) → WON | LOST | None (input missing)`.
- `pnl`: bet P&L and cumulative per-trader series.
- `repository`: read/write the 3 output CSVs, with atomic file writes.
- API:
  - `GET /fixtures`: list with type, names, start time, bet count, pending/settled counts.
  - `GET /fixtures/{id}`: details, required inputs, current result, selections, bets with status.
  - `PUT /fixtures/{id}/result`: body = inputs + operator_name. Validates, settles, persists, returns updated bets.
  - `DELETE /fixtures/{id}/result`: body = operator_name. Clears the result; its bets go back to pending; logged.
  - `GET /fixtures/{id}/history`: audit rows.
  - `GET /bets`: all bets with status/outcome/pnl (filterable).
  - `GET /traders/pnl` (optionally `GET /traders/{id}/pnl`): each trader's cumulative P&L series over time.

## 12. Frontend (React + MUI): screens
1. **Fixtures list**: participant and racing fixtures with resolution status (pending / partial / resolved).
2. **Fixture detail / result form**: a dynamic form based on §7. Submitting settles bets. Editing or clearing an existing result is allowed, and its history is shown.
3. **Bets table**: all bets with outcome and P&L.
4. **Trader P&L**: a cumulative P&L chart per trader.

Plus an operator-name selector (kept for the session).

## 13. Tests
- **Backend (pytest)**: each settlement rule, including boundaries (0-0, h=a, one either side of .5, Placed vs Win/EW, None vs Draw);
  P&L maths; cumulative P&L (a running sum per trader in bet_time order, and a trader with mixed Won/Lost bets nets correctly);
  partial inputs leave bets pending; re-resolve overwrites and appends history; clearing returns bets to pending;
  CSV round trip; API validation errors.
- **UI (Vitest + RTL)**: the form shows only the required fields per fixture; submit sends the correct payload;
  the bets table renders outcome and P&L; editing pre-fills the existing result.
- The README explains why each group exists and how to run it (`pytest`, `npm test`).

## 14. UI and validation decisions
1. The 3 individual fixtures with no bets are **shown, greyed out, as "no bets"**.
2. Fixtures list: **grouped by sport** (Football / Cricket / Horse racing), **sorted by start time**,
   **filterable by status** (pending / partial / resolved) and **searchable by name** (team, race, runner).
3. Bets table: shows **trader names**. Filters: **trader**, **fixture/market**, **status** (Pending / Won / Lost).
4. Validation: scores, counts and runs are **non-negative integers**. Bad input is rejected by the API (422) and the form.
5. A cricket **draw is allowed**: equal scores settle Match Odds as Draw, so Home and Away bets lose.
6. A result can be **cleared**: all its bets go back to pending (rows removed from `bet_resolutions.csv`),
   and the clear is logged in `resolution_history.csv`.
