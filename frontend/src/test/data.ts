import type {
  BetRow,
  FixtureDetail,
  FixtureSummary,
  HistoryEntry,
  Market,
  SelectionView,
  Trader,
  TraderPnl,
} from '../api/types'

export const FOOTBALL_ID = 5972107
export const CRICKET_ID = 4436505
export const RACE_ID = 2718302
export const NO_BETS_ID = 3163925

const base = {
  has_result: false,
  home: null,
  away: null,
  event_name: null,
  event_number: null,
  runner: null,
}

export const footballSummary: FixtureSummary = {
  ...base,
  fixture_id: FOOTBALL_ID,
  kind: 'participant',
  sport: 'football',
  sport_id: 10001,
  display_name: 'Fulham v Tottenham Hotspur',
  start_time: '2023-06-28T15:00:00Z',
  bet_count: 30,
  settled_count: 0,
  status: 'pending',
  home: 'Fulham',
  away: 'Tottenham Hotspur',
}

export const cricketSummary: FixtureSummary = {
  ...base,
  fixture_id: CRICKET_ID,
  kind: 'participant',
  sport: 'cricket',
  sport_id: 10004,
  display_name: 'Yorkshire v Surrey',
  start_time: '2023-05-28T12:00:00Z',
  bet_count: 10,
  settled_count: 4,
  status: 'partial',
  home: 'Yorkshire',
  away: 'Surrey',
}

export const raceSummary: FixtureSummary = {
  ...base,
  fixture_id: RACE_ID,
  kind: 'individual',
  sport: 'horse_racing',
  sport_id: 12,
  display_name: 'Epsom Derby R1 – Desert Crown',
  start_time: '2023-05-28T11:00:00Z',
  bet_count: 5,
  settled_count: 5,
  status: 'resolved',
  has_result: true,
  event_name: 'Epsom Derby',
  event_number: 1,
  runner: 'Desert Crown',
}

export const noBetsSummary: FixtureSummary = {
  ...base,
  fixture_id: NO_BETS_ID,
  kind: 'individual',
  sport: 'horse_racing',
  sport_id: 14,
  display_name: 'Melbourne Cup R1 – Verry Elleegant',
  start_time: '2023-05-28T05:00:00Z',
  bet_count: 0,
  settled_count: 0,
  status: 'no_bets',
  event_name: 'Melbourne Cup',
  event_number: 1,
  runner: 'Verry Elleegant',
}

export const summaries: FixtureSummary[] = [noBetsSummary, raceSummary, cricketSummary, footballSummary]

function selection(
  id: string,
  market_id: number,
  market_name: string,
  name: string,
  value: string | null,
  input_field: SelectionView['input_field'],
  counts: { bets: number; won?: number; lost?: number },
): SelectionView {
  const won = counts.won ?? 0
  const lost = counts.lost ?? 0
  return {
    selection_id: id,
    market_id,
    market_name,
    selection: name,
    value,
    bottom_price: '2.10',
    input_field,
    bet_count: counts.bets,
    won_count: won,
    lost_count: lost,
    pending_count: counts.bets - won - lost,
  }
}

export const footballDetail: FixtureDetail = {
  summary: footballSummary,
  required_inputs: ['score', 'first_to_score', 'total_cards', 'total_corners'],
  current_result: null,
  selections: [
    selection('s-mo', 11, 'Match Odds', 'Home', null, 'score', { bets: 10 }),
    selection('s-cs', 12, 'Correct score', 'Correct score', '2-4', 'score', { bets: 5 }),
    selection('s-cards', 14, 'Total cards', 'Over', '1.5', 'total_cards', { bets: 9 }),
    selection('s-corners', 15, 'Total corners', 'Under', '0.5', 'total_corners', { bets: 6 }),
    selection('s-fts', 16, 'First team to score', 'Home', null, 'first_to_score', { bets: 0 }),
  ],
  bets: [],
}

/** The same fixture after a partial result was saved (score + cards). */
export const footballResolved: FixtureDetail = {
  ...footballDetail,
  summary: { ...footballSummary, settled_count: 24, status: 'partial', has_result: true },
  current_result: {
    inputs: {
      kind: 'participant',
      home_score: 2,
      away_score: 1,
      first_to_score: 'HOME',
      total_cards: 4,
      total_corners: null,
    },
    operator_name: 'Alice',
    updated_at: '2026-11-30T14:02:00Z',
  },
  selections: [
    selection('s-mo', 11, 'Match Odds', 'Home', null, 'score', { bets: 10, won: 10 }),
    selection('s-cs', 12, 'Correct score', 'Correct score', '2-4', 'score', { bets: 5, lost: 5 }),
    selection('s-cards', 14, 'Total cards', 'Over', '1.5', 'total_cards', { bets: 9, won: 9 }),
    selection('s-corners', 15, 'Total corners', 'Under', '0.5', 'total_corners', { bets: 6 }),
    selection('s-fts', 16, 'First team to score', 'Home', null, 'first_to_score', { bets: 0 }),
  ],
}

export const cricketDetail: FixtureDetail = {
  summary: cricketSummary,
  required_inputs: ['score', 'runs_20_inns1'],
  current_result: null,
  selections: [
    selection('s-away', 11, 'Match Odds', 'Away', null, 'score', { bets: 6 }),
    selection('s-runs', 25, 'Total runs 20th over first innings', 'Over', '81.5', 'runs_20_inns1', { bets: 4 }),
  ],
  bets: [],
}

export const raceDetail: FixtureDetail = {
  summary: raceSummary,
  required_inputs: ['position'],
  current_result: {
    inputs: { kind: 'individual', position: 'WON' },
    operator_name: 'Bob',
    updated_at: '2026-11-30T10:00:00Z',
  },
  selections: [
    selection('s-win', 1, 'Win', 'Win', null, 'position', { bets: 3, won: 3 }),
    selection('s-place', 2, 'Place', 'Place', null, 'position', { bets: 2, lost: 2 }),
  ],
  bets: [],
}

export const noBetsDetail: FixtureDetail = {
  summary: noBetsSummary,
  required_inputs: [],
  current_result: null,
  selections: [],
  bets: [],
}

export const details: Record<number, FixtureDetail> = {
  [FOOTBALL_ID]: footballDetail,
  [CRICKET_ID]: cricketDetail,
  [RACE_ID]: raceDetail,
  [NO_BETS_ID]: noBetsDetail,
}

export const history: Record<number, HistoryEntry[]> = {
  [RACE_ID]: [
    {
      id: 1,
      fixture_id: RACE_ID,
      action: 'RESOLVE',
      old_inputs: null,
      new_inputs: { kind: 'individual', position: 'PLACED' },
      operator_name: 'Bob',
      changed_at: '2026-11-30T09:00:00Z',
    },
    {
      id: 2,
      fixture_id: RACE_ID,
      action: 'UPDATE',
      old_inputs: { kind: 'individual', position: 'PLACED' },
      new_inputs: { kind: 'individual', position: 'WON' },
      operator_name: 'Bob',
      changed_at: '2026-11-30T10:00:00Z',
    },
  ],
}

export const traders: Trader[] = [
  { trader_id: 't-alice', name: 'Alice' },
  { trader_id: 't-frank', name: 'Frank' },
]

export const markets: Market[] = [
  { market_id: 1, name: 'Win' },
  { market_id: 11, name: 'Match Odds' },
]

export const bets: BetRow[] = [
  {
    bet_id: 0,
    trader_id: 't-frank',
    trader_name: 'Frank',
    fixture_id: FOOTBALL_ID,
    fixture_name: 'Fulham v Tottenham Hotspur',
    market_id: 11,
    market_name: 'Match Odds',
    selection_id: 's-mo',
    selection: 'Home',
    value: null,
    stake_pence: 44800,
    price: '2.10',
    bet_time: '2023-05-25T15:27:00Z',
    status: 'WON',
    pnl_pence: 49280,
    resolved_at: '2026-11-30T14:02:00Z',
  },
  {
    bet_id: 1,
    trader_id: 't-alice',
    trader_name: 'Alice',
    fixture_id: RACE_ID,
    fixture_name: 'Epsom Derby R1 – Desert Crown',
    market_id: 1,
    market_name: 'Win',
    selection_id: 's-win',
    selection: 'Win',
    value: null,
    stake_pence: 1000,
    price: '12.75',
    bet_time: '2023-05-27T22:15:00Z',
    status: 'LOST',
    pnl_pence: -1000,
    resolved_at: '2026-11-30T10:00:00Z',
  },
  {
    bet_id: 2,
    trader_id: 't-alice',
    trader_name: 'Alice',
    fixture_id: FOOTBALL_ID,
    fixture_name: 'Fulham v Tottenham Hotspur',
    market_id: 14,
    market_name: 'Total cards',
    selection_id: 's-cards',
    selection: 'Over',
    value: '1.5',
    stake_pence: 500,
    price: '9.62',
    bet_time: '2023-05-26T10:00:00Z',
    status: 'PENDING',
    pnl_pence: null,
    resolved_at: null,
  },
]

export const traderPnl: TraderPnl[] = [
  {
    trader_id: 't-alice',
    trader_name: 'Alice',
    total_pnl_pence: 1500,
    settled_count: 2,
    pending_count: 1,
    series: [
      { bet_id: 5, bet_time: '2023-05-26T10:00:00Z', pnl_pence: 2500, cumulative_pnl_pence: 2500 },
      { bet_id: 1, bet_time: '2023-05-27T22:15:00Z', pnl_pence: -1000, cumulative_pnl_pence: 1500 },
    ],
  },
  {
    trader_id: 't-frank',
    trader_name: 'Frank',
    total_pnl_pence: -4400,
    settled_count: 1,
    pending_count: 3,
    series: [
      { bet_id: 0, bet_time: '2023-05-25T15:27:00Z', pnl_pence: -4400, cumulative_pnl_pence: -4400 },
    ],
  },
  {
    trader_id: 't-zed',
    trader_name: 'Zed',
    total_pnl_pence: 0,
    settled_count: 0,
    pending_count: 0,
    series: [],
  },
]
