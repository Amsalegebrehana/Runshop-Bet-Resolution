import type {
  FixtureResult,
  FixtureSummary,
  InputField,
  ParticipantResult,
  SelectionView,
} from '../../api/types'
import { firstToScoreLabel } from './labels'

export interface UnsettleItem {
  field: InputField
  previous: string
  selections: SelectionView[]
  /** Bets currently Won or Lost that will go back to Pending. */
  betCount: number
}

function shown(result: ParticipantResult, field: InputField, summary: FixtureSummary): string | null {
  if (field === 'score') {
    const { home_score: h, away_score: a } = result
    return h === null || h === undefined || a === null || a === undefined ? null : `${h}-${a}`
  }
  if (field === 'first_to_score') {
    return result.first_to_score ? firstToScoreLabel(result.first_to_score, summary) : null
  }
  const value = result[field as Exclude<InputField, 'score' | 'first_to_score' | 'position'>]
  return value === null || value === undefined ? null : String(value)
}

/** Fields that were filled in the stored result and are blank in the new one, with what they un-settle. */
export function diffResult(
  current: FixtureResult | null | undefined,
  next: FixtureResult,
  required: InputField[],
  selections: SelectionView[],
  summary: FixtureSummary,
): UnsettleItem[] {
  if (!current || current.kind !== 'participant' || next.kind !== 'participant') return []
  const items: UnsettleItem[] = []
  for (const field of required) {
    const previous = shown(current, field, summary)
    if (previous === null || shown(next, field, summary) !== null) continue
    const affected = selections.filter((s) => s.input_field === field)
    items.push({
      field,
      previous,
      selections: affected,
      betCount: affected.reduce((n, s) => n + s.won_count + s.lost_count, 0),
    })
  }
  return items
}
