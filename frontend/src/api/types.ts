// Hand-written mirror of backend/app/api/schemas.py.
// Money is integer pence. Prices are decimal strings and must never be converted to numbers.

export type FixtureKind = 'participant' | 'individual'
export type Sport = 'football' | 'cricket' | 'horse_racing'
export type FixtureStatus = 'no_bets' | 'pending' | 'partial' | 'resolved'
export type BetStatus = 'PENDING' | 'WON' | 'LOST'
export type HistoryAction = 'RESOLVE' | 'UPDATE' | 'CLEAR'
export type FirstToScore = 'HOME' | 'AWAY' | 'NONE'
export type RacePosition = 'WON' | 'PLACED' | 'UNPLACED'
export type InputField =
  | 'score'
  | 'first_to_score'
  | 'total_cards'
  | 'total_corners'
  | 'runs_20_inns1'
  | 'runs_20_inns2'
  | 'position'

export interface FixtureSummary {
  fixture_id: number
  kind: FixtureKind
  sport: Sport
  sport_id: number
  display_name: string
  start_time: string
  bet_count: number
  settled_count: number
  status: FixtureStatus
  has_result: boolean
  home: string | null
  away: string | null
  event_name: string | null
  event_number: number | null
  runner: string | null
}

export interface ParticipantResult {
  kind: 'participant'
  home_score?: number | null
  away_score?: number | null
  first_to_score?: FirstToScore | null
  total_cards?: number | null
  total_corners?: number | null
  runs_20_inns1?: number | null
  runs_20_inns2?: number | null
}

export interface IndividualResult {
  kind: 'individual'
  position: RacePosition
}

export type FixtureResult = ParticipantResult | IndividualResult

export interface CurrentResult {
  inputs: FixtureResult
  operator_name: string
  updated_at: string
}

export interface SelectionView {
  selection_id: string
  market_id: number
  market_name: string
  selection: string
  value: string | null
  bottom_price: string
  input_field: InputField
  bet_count: number
  won_count: number
  lost_count: number
  pending_count: number
}

export interface BetRow {
  bet_id: number
  trader_id: string
  trader_name: string
  fixture_id: number
  fixture_name: string
  market_id: number
  market_name: string
  selection_id: string
  selection: string
  value: string | null
  stake_pence: number
  price: string
  bet_time: string
  status: BetStatus
  pnl_pence: number | null
  resolved_at: string | null
}

export interface FixtureDetail {
  summary: FixtureSummary
  required_inputs: InputField[]
  current_result: CurrentResult | null
  selections: SelectionView[]
  bets: BetRow[]
}

export interface HistoryEntry {
  id: number
  fixture_id: number
  action: HistoryAction
  old_inputs: Record<string, unknown> | null
  new_inputs: Record<string, unknown> | null
  operator_name: string
  changed_at: string
}

export interface Trader {
  trader_id: string
  name: string
}

export interface Market {
  market_id: number
  name: string
}

export interface PnlPoint {
  bet_id: number
  bet_time: string
  pnl_pence: number
  cumulative_pnl_pence: number
}

export interface TraderPnl {
  trader_id: string
  trader_name: string
  total_pnl_pence: number
  settled_count: number
  pending_count: number
  series: PnlPoint[]
}

export interface FixtureFilters {
  sport?: Sport
  status?: FixtureStatus
  q?: string
}

export interface BetFilters {
  trader_id?: string
  fixture_id?: number
  market_id?: number
  status?: BetStatus
}
