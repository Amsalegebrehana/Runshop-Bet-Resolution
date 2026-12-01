import { z } from 'zod'
import type { InputField } from '../../api/types'
import type { FormValues } from './formValues'

const WHOLE = /^\d+$/

/** The form keys each input field writes to. */
export const FIELD_KEYS: Record<InputField, (keyof FormValues)[]> = {
  score: ['home_score', 'away_score'],
  first_to_score: ['first_to_score'],
  total_cards: ['total_cards'],
  total_corners: ['total_corners'],
  runs_20_inns1: ['runs_20_inns1'],
  runs_20_inns2: ['runs_20_inns2'],
  position: ['position'],
}

export const MESSAGES = {
  whole: 'Enter a whole number, 0 or more',
  bothScores: 'Enter both scores, or neither',
  atLeastOne: 'Enter at least one result, or use Clear result',
  position: 'Choose a finishing position',
  noGoalNeedsNilNil: '"No goal" needs a 0-0 score',
  nilNilNeedsNoGoal: 'A 0-0 score needs "No goal" as first to score',
}

/**
 * Validation for the inputs a fixture needs. Mirrors the backend rules (BACKEND_PLAN §3),
 * so the form never sends a payload the API would reject.
 */
export function buildResultSchema(required: InputField[]) {
  const keys = required.flatMap((f) => FIELD_KEYS[f])
  return z
    .object({
      home_score: z.string(),
      away_score: z.string(),
      first_to_score: z.enum(['HOME', 'AWAY', 'NONE', '']),
      total_cards: z.string(),
      total_corners: z.string(),
      runs_20_inns1: z.string(),
      runs_20_inns2: z.string(),
      position: z.enum(['WON', 'PLACED', 'UNPLACED', '']),
    })
    .superRefine((v: FormValues, ctx) => {
      const issue = (path: keyof FormValues, message: string) =>
        ctx.addIssue({ code: 'custom', path: [path], message })

      if (required.includes('position')) {
        if (v.position === '') issue('position', MESSAGES.position)
        return
      }
      if (keys.length === 0) return

      for (const key of keys) {
        if (key !== 'first_to_score' && v[key] !== '' && !WHOLE.test(v[key])) {
          issue(key, MESSAGES.whole)
        }
      }
      if (keys.every((key) => v[key] === '')) {
        issue(keys[0], MESSAGES.atLeastOne)
        return
      }
      if (required.includes('score')) {
        if (v.home_score === '' && v.away_score !== '') issue('home_score', MESSAGES.bothScores)
        if (v.away_score === '' && v.home_score !== '') issue('away_score', MESSAGES.bothScores)
      }
      const scored = WHOLE.test(v.home_score) && WHOLE.test(v.away_score)
      if (required.includes('first_to_score') && scored && v.first_to_score !== '') {
        const nilNil = Number.parseInt(v.home_score, 10) + Number.parseInt(v.away_score, 10) === 0
        if (v.first_to_score === 'NONE' && !nilNil) issue('first_to_score', MESSAGES.noGoalNeedsNilNil)
        if (nilNil && v.first_to_score !== 'NONE') issue('first_to_score', MESSAGES.nilNilNeedsNoGoal)
      }
    })
}
