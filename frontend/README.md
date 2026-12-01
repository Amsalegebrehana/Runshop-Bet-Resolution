# Bet Resolution — Frontend

React + TypeScript + MUI app for operators to enter fixture results and review bets and trader P&L.
Design: [../FRONTEND_PLAN.md](../FRONTEND_PLAN.md). Talks to the FastAPI backend in [../backend](../backend/README.md).

## Run

```bash
# terminal 1: the API on :8000
cd backend && uv sync && uv run uvicorn app.main:app --reload

# terminal 2: the app on http://localhost:5173
cd frontend
npm install
npm run dev
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server on :5173 |
| `npm test` | Vitest + coverage; **fails below 100%** statements/branches/functions/lines |
| `npm run test:watch` | Vitest in watch mode |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | oxlint |
| `npm run build` | Type-check and production build |

The API URL comes from `VITE_API_URL` (default `http://localhost:8000`; see `.env.example`).

## Screens

| Route | Screen |
|---|---|
| `/fixtures` | Fixtures grouped by sport, sorted by start time, filterable by status and searchable. Click a row to open the result drawer. `?fixture=<id>` opens it directly, so links can be shared |
| `/bets` | All bets in a DataGrid. Trader / fixture / market / status filters go to the API; sorting and paging are client-side |
| `/pnl` | Per-trader summary table and a cumulative P&L chart. Click a trader to show only their line |

The operator name is entered in the top bar (or in the drawer when it's empty) and kept in **sessionStorage**:
it survives reloads but not closing the tab, so a shared desk doesn't inherit the last person's name.

## How the result form works

- The form shows only the inputs in the fixture's `required_inputs` from the API, labelled with real names (e.g. "Fulham", "Desert Crown finished").
  Each input maps to one component in [fieldRegistry.ts](src/features/resolution/fields/fieldRegistry.ts).
- Validation ([buildResultSchema.ts](src/features/resolution/buildResultSchema.ts)) mirrors the backend: whole numbers ≥ 0, both scores or neither,
  at least one field, and first-to-score vs 0-0 checked both ways. Any 422 from the API is still mapped back onto the field, or shown as an alert.
- Saving is a **full replacement**: every required field is sent, and blanks go as `null` ([toPayload.ts](src/features/resolution/toPayload.ts)).
  If a field that had a value is now blank, a dialog lists the bets that will go back to Pending before anything is sent.
- **Clear result** asks for confirmation, then sends `DELETE`. Closing the drawer with unsaved edits asks first.

## Money and prices

- Money is integer pence from the API, formatted with integer maths ([money.ts](src/utils/money.ts)).
- Prices stay **strings** exactly as the API sends them (`"2.10"` is shown as `2.10`). The bets grid sorts them with
  [compareDecimalStrings](src/utils/decimal.ts), digit by digit. [priceGuard.test.ts](src/priceGuard.test.ts) fails the build if any
  source file passes a price to `Number`/`parseFloat`/`parseInt`. It stands in for the ESLint rule in the plan, as this project uses oxlint.
- Times are shown in UK time (`Europe/London`).

## Tests

100 tests, run with `npm test`. MSW mocks the API at the network layer, so the real TanStack Query hooks, router and forms run
in every component test ([src/test/server.ts](src/test/server.ts), mock data in [src/test/data.ts](src/test/data.ts)).

| File | Why it exists |
|---|---|
| `utils/utils.test.ts`, `api/apiClient.test.ts` | Money formatting, price comparison, dates; URL building and error handling |
| `features/resolution/resolution.test.ts` | Every validation rule (interlock in both directions), payload shape (blanks → `null`), un-settle diff, server-error mapping, labels |
| `features/resolution/ResultForm.test.tsx` | Fields per fixture type, pre-fill, exact PUT payload, un-settle dialog (cancel sends nothing), 422 handling, clear confirmation, operator name, unsaved-changes guard |
| `features/fixtures/FixturesPage.test.tsx` | Grouping, "No bets" rows disabled, status filter, search, collapse, drawer URL, error + retry |
| `features/bets/BetsPage.test.tsx` | Outcome chips, £ P&L, **price `"2.10"` unchanged**, filters sent as query params, reset |
| `features/pnl/*.test.ts(x)` | Shared time axis for the chart, summary totals match the series, single-trader view |
| `app/app.test.tsx` | Routing, tabs, sessionStorage (including blocked storage) |
| `priceGuard.test.ts` | No source file converts a price to a number |

## Known limitations

- While the drawer is open, the success snackbar sits outside it and is hidden from screen readers (MUI marks content outside a modal `aria-hidden`).
- The production bundle is about 1 MB minified (mostly MUI X); it isn't code-split.
