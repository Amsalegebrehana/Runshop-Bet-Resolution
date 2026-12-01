# Frontend Plan — Runshop Bet Resolution

Builds on [SPEC.md](SPEC.md) and [BACKEND_PLAN.md](BACKEND_PLAN.md).

## Decisions (from Q&A)
| Topic | Decision |
|---|---|
| Setup | `frontend/` next to `backend/`, Vite + React + TypeScript, npm. API base URL from `VITE_API_URL` (default `http://localhost:8000`) |
| UI kit | Material-UI (MUI) |
| Server state | **TanStack Query** (no Redux) |
| Client state | Component state + **one small React Context** (operator name, filters) |
| Forms | **React Hook Form + Zod** |
| Result entry | **Side drawer** on the Fixtures list (the operator never leaves the queue) |
| Navigation | **Top app bar with tabs**: Fixtures · Bets · Trader P&L. React Router URLs |
| Bets table | **MUI X DataGrid** (free, MIT) |
| P&L chart | **MUI X Charts** (free) `LineChart` |
| Operator name | **sessionStorage**: survives reloads, cleared when the tab closes, so a shared desk doesn't inherit the last person's name |

## 1. Simplicity principles
- Three screens, one main job each: **resolve** (Fixtures), **look up** (Bets), **review** (Trader P&L).
- The form shows only the inputs that a fixture's markets need, labelled with real team or runner names (e.g. "Fulham goals", not "home_score").
- Status is always visible as a coloured chip: Pending (grey) · Partial (amber) · Resolved (green) · No bets (disabled).
- Money is shown as £ with 2 decimals, green for a profit and red for a loss. **Prices are shown exactly as the API sends them** (see §4.6).
- Nothing changes by accident: clearing a result needs confirmation, un-settling bets by blanking a field needs confirmation,
  and a form with unsaved changes warns before the drawer closes.

## 2. Screens and navigation
```
┌──────────────────────────────────────────────────────────────────────┐
│ Runshop Bet Resolution   [Fixtures] [Bets] [Trader P&L]  Operator: ▾ │
└──────────────────────────────────────────────────────────────────────┘
```
| Route | Screen |
|---|---|
| `/` | Redirects to `/fixtures` |
| `/fixtures` | Fixtures list. `?fixture=<id>` opens the drawer, so the link can be shared and survives a reload |
| `/bets` | Bets table |
| `/pnl` | Trader P&L |

**Fixtures (`/fixtures`)**
```
[Search team / race / runner ]  [All | Pending | Partial | Resolved]
▾ Football (10)
   Bayern Munich v Borussia Dortmund   28 May 18:00   12/53 settled   [Partial]
   …
▾ Cricket (5)
▾ Horse racing (18)
   Melbourne Cup #1 – Verry Elleegant  28 May 05:00   –               [No bets] (greyed)
```
Sport groups are collapsible sections, each sorted by start time. Clicking a row opens the drawer on the right:
```
┌ Fulham v Tottenham Hotspur · Football · 28 Jun 15:00 ────────── ✕ ┐
│ RESULT                                                            │
│  Fulham [ 2 ]  –  [ 1 ] Tottenham                                 │
│  First to score  (Fulham) (Tottenham) (No goal)                   │
│  Total cards [   ]   Total corners [   ]                          │
│  [Save result]                          [Clear result]            │
│ SELECTIONS                                                        │
│  Match Odds · Home ..................... 14 bets   [Won]          │
│  Total cards · Over 1.5 ................  9 bets   [Pending]      │
│ HISTORY (collapsed)                                               │
│  30 Nov 14:02  Alice  UPDATE  cards: – → 4                        │
└───────────────────────────────────────────────────────────────────┘
```

**Bets (`/bets`)**: filter bar (Trader ▾, Fixture ▾, Market ▾, Status ▾, Reset) above a DataGrid.
Columns: Bet ID, Time, Trader, Fixture, Market, Selection, Value, Stake £, Price, Status, P&L £.
Filters are sent to the API as `GET /bets` query params. Column sorting and paging happen in the DataGrid on the client.

**Trader P&L (`/pnl`)**: a summary table (Trader, Settled, Pending, Total P&L £) plus a line chart of cumulative P&L over
`bet_time`, one line per trader. Clicking a trader in the table or legend shows that trader's line alone.

**Operator name**: a select/free-text box in the app bar, saved to sessionStorage. If it's empty, Save and Clear are disabled
and a short message says why. A **"Saving as Alice"** label sits next to the Save and Clear buttons, so the name being
recorded is visible at the moment it's recorded.

## 3. State and data fetching

### Where each kind of state lives
| State | Lives in |
|---|---|
| Server data (fixtures, detail, history, bets, traders, markets, P&L) | **TanStack Query cache** only, never copied elsewhere |
| Operator name | `AppStateContext`, synced to sessionStorage |
| Fixtures filters (search, status, collapsed groups), bets filters | `AppStateContext`, so they survive switching tabs |
| Which fixture is open | URL `?fixture=<id>` |
| Form values, dialogs, snackbars | Local component state / React Hook Form |

`AppStateContext` is one small provider (`useState` + a `useEffect` that writes the operator name to sessionStorage; storage access is wrapped in try/catch so a blocked storage still works in memory).
Nothing else is global.

### Query keys and hooks (`api/queries.ts`)
| Hook | HTTP | Query key |
|---|---|---|
| `useFixtures(filters)` | GET /fixtures | `['fixtures', filters]` |
| `useFixture(id)` | GET /fixtures/{id} | `['fixture', id]` |
| `useFixtureHistory(id)` | GET /fixtures/{id}/history | `['fixture', id, 'history']` |
| `useBets(filters)` | GET /bets | `['bets', filters]` |
| `useTraders()` / `useMarkets()` | GET /traders, /markets | `['traders']`, `['markets']` (`staleTime: Infinity`, as they never change) |
| `useTraderPnl()` | GET /traders/pnl | `['traderPnl']` |
| `useResolveFixture()` | PUT /fixtures/{id}/result | mutation |
| `useClearFixtureResult()` | DELETE /fixtures/{id}/result | mutation |

After either mutation succeeds:
- `setQueryData(['fixture', id], response)` updates the drawer immediately from the returned `FixtureDetail`.
- `invalidateQueries` for `['fixture', id, 'history']`, `['fixtures']`, `['bets']`, `['traderPnl']` refetches the other screens.

A tiny `apiClient.ts` (a `fetch` wrapper) adds the base URL, sends and parses JSON, and turns non-2xx responses into an `ApiError`
that carries the status and the 422 `detail` array.

### API types (`api/types.ts`)
TypeScript types written by hand to mirror the backend's `schemas.py`.
Money is `number` in pence (integers). **Prices are `string`.** Datetimes are ISO `string`.

## 4. Dynamic result form

### 4.1 Driven by the backend
`GET /fixtures/{id}` returns `required_inputs` (e.g. `["score","first_to_score","total_cards"]`), `current_result`,
and the selections, each with its `input_field` and `bet_count`.
The form renders exactly the required inputs. No market logic is duplicated in the frontend.

### 4.2 Field registry (`features/resolution/fields/fieldRegistry.ts`)
| Input | Component | UI |
|---|---|---|
| `score` | `ScoreField` | Two number boxes labelled with participant names → `home_score`, `away_score` |
| `total_cards`, `total_corners` | `CountField` | One number box |
| `runs_20_inns1`, `runs_20_inns2` | `CountField` | "Runs at 20 overs – 1st innings" / "2nd innings" |
| `first_to_score` | `FirstToScoreField` | Toggle buttons: {Home name} · {Away name} · No goal |
| `position` | `RacePositionField` | Toggle buttons: Won · Placed (2nd–3rd) · Unplaced |

Adding a market later means adding one registry entry.

### 4.3 Validation (`buildResultSchema(requiredInputs)` → Zod)
Mirrors BACKEND_PLAN §3 exactly, so the client never sends a payload the API would reject with a 422:
- Every field is optional (partial resolution), but at least one must be filled. If all are blank, use **Clear result** instead.
- Numbers are whole numbers ≥ 0. Empty means "not known".
- Home and away scores: both or neither.
- **First to score and 0-0 must agree both ways** (checked only when both a score and first to score are filled in):
  - "No goal" requires a 0-0 score.
  - A 0-0 score requires "No goal". Fulham or Tottenham as first to score with 0-0 is an error.
- Racing: a position is required.

The backend stays the authority. Any 422 response is mapped back onto the matching fields, or shown as an alert at the top of the form.

### 4.4 Blanking a field = "not known" again (un-settles that market)
- The PUT is a **full replacement** of the fixture's inputs (BACKEND_PLAN §3).
- `toPayload(values, requiredInputs, kind)` sends **every required field**. Blank fields go as explicit `null`, never left out.
  A field the operator deliberately blanked and one never filled both mean "not known", and the history row shows the change (`4 → null`).
- **Effect:** blanking a previously filled field sends its market's bets **back to pending**.
- **Confirmation:** before saving, the form compares the new values with `current_result`. If any filled field is now blank, a dialog
  lists what will be un-settled, using each selection's `input_field` and `bet_count`:
  > "Total cards was 4 and is now empty. 9 bets on *Total cards · Over 1.5* will go back to Pending. Continue?"
- Removing every input is not a field edit. That's **Clear result** (its own confirm dialog, then DELETE).

### 4.5 Flow
1. Open the drawer. `defaultValues` come from `current_result`, so editing is pre-filled.
2. Edit fields. The Zod schema validates as the operator types.
3. **Save result** (also Enter). If anything would be un-settled, the §4.4 dialog appears first. Then `useResolveFixture`.
   On success, a snackbar says "Settled 14 bets · 3 pending · 9 returned to pending" and the selection chips update.
4. **Clear result**: confirm dialog → `useClearFixtureResult`.
5. Save is disabled while the form is unchanged or invalid, or the operator name is empty.

### 4.6 Prices are never converted to numbers
The backend sends `price` and `bottom_price` as strings to avoid float drift. The frontend keeps them that way:
- Types: `price: string`. **Nowhere calls `Number(price)` / `parseFloat(price)`.** Prices are rendered as the raw string.
- DataGrid price column: `type: 'string'`, with a `sortComparator` from `utils/decimal.ts` (`compareDecimalStrings`) that compares
  the integer and fraction parts as digits, so sorting is numeric with no float conversion.
- The form's number inputs are only used for operator integers (scores, counts, runs). They're parsed with
  `Number.parseInt` and checked with `Number.isInteger`, and prices never go through them.
- Money: `formatPence(pence: number)` uses integer maths (`Math.trunc(abs / 100)` and `abs % 100`, padded) and never divides into a float.
  The P&L chart plots integer pence and formats the axis labels with `formatPence`.
- An ESLint `no-restricted-syntax` rule flags `Number(`/`parseFloat(` used on any `price` identifier, and a unit test checks
  that a price such as `"2.10"` renders as `2.10`, not `2.1`.

## 5. Component structure
```
frontend/src/
├── main.tsx                     # QueryClientProvider, ThemeProvider, AppStateProvider, RouterProvider
├── app/
│   ├── router.tsx               # routes from §2
│   ├── theme.ts
│   └── AppStateContext.tsx      # operatorName (sessionStorage) + fixtures/bets filters
├── api/
│   ├── apiClient.ts             # fetch wrapper, base URL, ApiError
│   ├── queries.ts               # useFixtures, useFixture, useBets, useTraderPnl, mutations…
│   └── types.ts
├── components/                  # shared, no data fetching
│   ├── AppLayout.tsx            # AppBar + Tabs + OperatorField + <Outlet/>
│   ├── OperatorField.tsx  StatusChip.tsx  Money.tsx  LoadingState.tsx  ErrorState.tsx  ConfirmDialog.tsx
├── features/
│   ├── fixtures/     FixturesPage.tsx  FixtureFilters.tsx  SportGroup.tsx  FixtureRow.tsx
│   ├── resolution/   FixtureDrawer.tsx  ResultForm.tsx  UnsettleConfirmDialog.tsx  SelectionList.tsx  HistoryList.tsx
│   │                 buildResultSchema.ts  toPayload.ts  diffResult.ts
│   │                 fields/{fieldRegistry,ScoreField,CountField,FirstToScoreField,RacePositionField}.tsx
│   ├── bets/         BetsPage.tsx  BetFilters.tsx  betColumns.tsx
│   └── pnl/          TraderPnlPage.tsx  PnlChart.tsx  PnlSummaryTable.tsx
└── utils/            money.ts (formatPence)  decimal.ts (compareDecimalStrings)  dates.ts (formatDateTime)
```
Rule: `*Page` and `FixtureDrawer` components call the query hooks. Everything below them takes props only, which keeps them easy to test.
`diffResult(current, next, selections)` is a pure function that returns the fields being blanked and the selections and bet counts they un-settle.

## 6. Loading, errors and empty states
- Lists and the table show skeletons while loading. The drawer shows a spinner inside the drawer.
- If the API can't be reached, an `ErrorState` appears with a Retry button (`refetch`).
- If no fixtures match a filter, a short "No fixtures match" message appears with a Reset filters button.

## 7. Tests (Vitest + React Testing Library + MSW)
MSW mocks the API at the network layer, so the real TanStack Query hooks run in tests (a fresh `QueryClient` per test, retries off).
- **Unit**:
  - `buildResultSchema`: every rule, including the interlock **in both directions** (No goal + 2-1 fails, 0-0 + Home fails, 0-0 + No goal passes).
  - `toPayload`: blank required fields are sent as `null`, never left out; `kind` added.
  - `diffResult`: filled → blank is detected, with the right selections and bet counts.
  - `formatPence` (sign, 2dp, £, integer maths); `compareDecimalStrings` (`"10.5"` > `"9.62"`, `"2.10"` = `"2.1"`).
- **ResultForm**: football / cricket / racing fixtures each show only their required fields; editing pre-fills from `current_result`;
  submit sends the exact payload; blanking a field shows the un-settle dialog, and cancelling sends nothing;
  a 422 from the server appears on the right field; Save is disabled without an operator name; the "Saving as …" label shows the current name; the name survives a re-render from sessionStorage.
- **FixturesPage**: grouping by sport, status filter, search, "No bets" rows disabled, clicking a row opens the drawer (URL `?fixture=`).
- **Clear result**: the confirm dialog appears before the DELETE call.
- **BetsPage**: renders outcome chips and £ P&L; **a price such as `"2.10"` is rendered unchanged**; changing a filter sends the right query params.
- **TraderPnlPage**: the summary table totals match the mocked series.

Run: `cd frontend && npm install && npm test`. Dev server: `npm run dev` (http://localhost:5173).

## 8. Build order
1. Scaffold Vite + MUI + QueryClient + AppStateContext + router + AppLayout with tabs.
2. `apiClient` + types + query hooks + Fixtures list.
3. Drawer + dynamic ResultForm + resolve/clear + un-settle confirmation.
4. Bets page.
5. Trader P&L page.
6. Tests + README section.

## 9. Dependencies
`@mui/material @emotion/react @emotion/styled @mui/icons-material @mui/x-data-grid @mui/x-charts`
`@tanstack/react-query react-router-dom react-hook-form zod @hookform/resolvers`
Dev: `vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom msw @tanstack/react-query-devtools`

## 10. Defaults chosen in this plan (veto any)
- **MSW** for mocking the API in tests.
- API types written **by hand** rather than generated from FastAPI's OpenAPI schema.
- The drawer state lives in the URL (`?fixture=<id>`), not in Context.
- Bets filters go to the server. Sorting and paging stay client-side in the DataGrid.
- The success message after a save shows how many bets were settled, how many are pending, and how many went back to pending.
- An unsaved-changes warning appears when closing the drawer.
- An ESLint rule guards against converting prices to numbers.
- A "Saving as …" label next to Save and Clear.
