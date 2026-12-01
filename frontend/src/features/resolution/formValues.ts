import type { FirstToScore, FixtureResult, RacePosition } from '../../api/types'

/** Form state: numbers are kept as strings so that '' can mean "not known yet". */
export interface FormValues {
  home_score: string
  away_score: string
  first_to_score: FirstToScore | ''
  total_cards: string
  total_corners: string
  runs_20_inns1: string
  runs_20_inns2: string
  position: RacePosition | ''
}

export type CountKey = 'total_cards' | 'total_corners' | 'runs_20_inns1' | 'runs_20_inns2'
export const COUNT_KEYS: CountKey[] = ['total_cards', 'total_corners', 'runs_20_inns1', 'runs_20_inns2']
export const NUMBER_KEYS = ['home_score', 'away_score', ...COUNT_KEYS] as const
export const FORM_KEYS = [...NUMBER_KEYS, 'first_to_score', 'position'] as const

export const EMPTY_VALUES: FormValues = {
  home_score: '',
  away_score: '',
  first_to_score: '',
  total_cards: '',
  total_corners: '',
  runs_20_inns1: '',
  runs_20_inns2: '',
  position: '',
}

function text(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value)
}

/** Pre-fill the form from the fixture's stored result (or blank when there is none). */
export function fromResult(result: FixtureResult | undefined): FormValues {
  if (!result) return { ...EMPTY_VALUES }
  if (result.kind === 'individual') return { ...EMPTY_VALUES, position: result.position }
  return {
    ...EMPTY_VALUES,
    home_score: text(result.home_score),
    away_score: text(result.away_score),
    first_to_score: result.first_to_score ?? '',
    total_cards: text(result.total_cards),
    total_corners: text(result.total_corners),
    runs_20_inns1: text(result.runs_20_inns1),
    runs_20_inns2: text(result.runs_20_inns2),
  }
}
