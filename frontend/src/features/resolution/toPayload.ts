import type { FixtureKind, FixtureResult, InputField, ParticipantResult, RacePosition } from '../../api/types'
import type { CountKey, FormValues } from './formValues'

function toInt(value: string): number | null {
  return value === '' ? null : Number.parseInt(value, 10)
}

/**
 * Build the PUT body. The PUT is a full replacement, so every required field is sent:
 * a blank field goes as an explicit null ("not known"), never left out.
 */
export function toPayload(values: FormValues, required: InputField[], kind: FixtureKind): FixtureResult {
  if (kind === 'individual') return { kind, position: values.position as RacePosition }
  const result: ParticipantResult = { kind }
  for (const field of required) {
    if (field === 'score') {
      result.home_score = toInt(values.home_score)
      result.away_score = toInt(values.away_score)
    } else if (field === 'first_to_score') {
      result.first_to_score = values.first_to_score || null
    } else {
      result[field as CountKey] = toInt(values[field as CountKey])
    }
  }
  return result
}
