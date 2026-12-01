import { describe, expect, it } from 'vitest'
import { ApiError } from '../../api/apiClient'
import type { InputField, ParticipantResult } from '../../api/types'
import { footballDetail, footballResolved, raceDetail } from '../../test/data'
import { buildResultSchema, MESSAGES } from './buildResultSchema'
import { diffResult } from './diffResult'
import { describeChanges } from './describeChanges'
import { savedMessage } from './savedMessage'
import { EMPTY_VALUES, fromResult, type FormValues } from './formValues'
import { fieldLabel, firstToScoreLabel, scoreUnit, selectionLabel } from './labels'
import { mapServerError } from './serverErrors'
import { toPayload } from './toPayload'

const FOOTBALL: InputField[] = ['score', 'first_to_score', 'total_cards', 'total_corners']
const v = (patch: Partial<FormValues>): FormValues => ({ ...EMPTY_VALUES, ...patch })

function issues(required: InputField[], values: FormValues): Record<string, string> {
  const result = buildResultSchema(required).safeParse(values)
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]))
}

describe('buildResultSchema', () => {
  it('accepts a partial result', () => {
    expect(issues(FOOTBALL, v({ total_cards: '3' }))).toEqual({})
    expect(issues(FOOTBALL, v({ home_score: '2', away_score: '1' }))).toEqual({})
  })

  it('needs at least one field', () => {
    expect(issues(FOOTBALL, v({}))).toEqual({ home_score: MESSAGES.atLeastOne })
    expect(issues(['total_corners'], v({}))).toEqual({ total_corners: MESSAGES.atLeastOne })
  })

  it.each(['-1', '1.5', 'abc', '1e3'])('rejects %s as a count', (bad) => {
    expect(issues(FOOTBALL, v({ total_cards: bad }))).toEqual({ total_cards: MESSAGES.whole })
  })

  it('needs both scores or neither', () => {
    expect(issues(FOOTBALL, v({ home_score: '1' }))).toEqual({ away_score: MESSAGES.bothScores })
    expect(issues(FOOTBALL, v({ away_score: '1' }))).toEqual({ home_score: MESSAGES.bothScores })
  })

  it('checks first to score against 0-0 in both directions', () => {
    expect(issues(FOOTBALL, v({ home_score: '2', away_score: '1', first_to_score: 'NONE' }))).toEqual({
      first_to_score: MESSAGES.noGoalNeedsNilNil,
    })
    expect(issues(FOOTBALL, v({ home_score: '0', away_score: '0', first_to_score: 'HOME' }))).toEqual({
      first_to_score: MESSAGES.nilNilNeedsNoGoal,
    })
    expect(issues(FOOTBALL, v({ home_score: '0', away_score: '0', first_to_score: 'NONE' }))).toEqual({})
    expect(issues(FOOTBALL, v({ home_score: '1', away_score: '0', first_to_score: 'AWAY' }))).toEqual({})
  })

  it('skips the interlock until both are filled, or when the fixture has no first-to-score market', () => {
    expect(issues(FOOTBALL, v({ first_to_score: 'NONE' }))).toEqual({})
    expect(issues(FOOTBALL, v({ home_score: '0', away_score: '0' }))).toEqual({})
    expect(issues(['score'], v({ home_score: '0', away_score: '0', first_to_score: 'HOME' }))).toEqual({})
  })

  it('accepts a fixture with no score market', () => {
    expect(issues(['total_cards'], v({ total_cards: '1' }))).toEqual({})
  })

  it('ignores fields the fixture does not need', () => {
    expect(issues(['score'], v({ home_score: '1', away_score: '1', total_cards: 'junk' }))).toEqual({})
  })

  it('requires a race position', () => {
    expect(issues(['position'], v({}))).toEqual({ position: MESSAGES.position })
    expect(issues(['position'], v({ position: 'PLACED' }))).toEqual({})
  })

  it('accepts anything when nothing is required', () => {
    expect(issues([], v({}))).toEqual({})
  })
})

describe('toPayload', () => {
  it('sends every required field, blanks as explicit null', () => {
    expect(toPayload(v({ total_cards: '4', first_to_score: 'AWAY' }), FOOTBALL, 'participant')).toEqual({
      kind: 'participant',
      home_score: null,
      away_score: null,
      first_to_score: 'AWAY',
      total_cards: 4,
      total_corners: null,
    })
  })

  it('leaves out fields the fixture does not take', () => {
    expect(toPayload(v({ home_score: '10', away_score: '0', runs_20_inns1: '' }), ['score', 'runs_20_inns1'], 'participant')).toEqual({
      kind: 'participant',
      home_score: 10,
      away_score: 0,
      runs_20_inns1: null,
    })
  })

  it('builds an individual result', () => {
    expect(toPayload(v({ position: 'UNPLACED' }), ['position'], 'individual')).toEqual({
      kind: 'individual',
      position: 'UNPLACED',
    })
  })
})

describe('fromResult', () => {
  it('pre-fills from a stored result, nulls as blanks', () => {
    expect(fromResult(footballResolved.current_result!.inputs)).toEqual(
      v({ home_score: '2', away_score: '1', first_to_score: 'HOME', total_cards: '4' }),
    )
    expect(fromResult({ kind: 'participant', runs_20_inns1: 90, runs_20_inns2: 80, total_corners: 0 })).toEqual(
      v({ runs_20_inns1: '90', runs_20_inns2: '80', total_corners: '0' }),
    )
    expect(fromResult(raceDetail.current_result!.inputs)).toEqual(v({ position: 'WON' }))
    expect(fromResult(undefined)).toEqual(EMPTY_VALUES)
  })
})

describe('diffResult', () => {
  const { summary, selections, current_result } = footballResolved
  const current = current_result!.inputs as ParticipantResult

  it('finds filled fields that are now blank, with the bets they un-settle', () => {
    const next = { kind: 'participant' as const, home_score: null, away_score: null, first_to_score: null, total_cards: 4, total_corners: null }
    const items = diffResult(current, next, FOOTBALL, selections, summary)
    expect(items.map((i) => [i.field, i.previous, i.betCount])).toEqual([
      ['score', '2-1', 15],
      ['first_to_score', 'Fulham', 0],
    ])
    expect(items[0].selections.map((s) => s.selection_id)).toEqual(['s-mo', 's-cs'])
  })

  it('reports cards blanked', () => {
    const next = { ...current, total_cards: null }
    const items = diffResult(current, next, FOOTBALL, selections, summary)
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ field: 'total_cards', previous: '4', betCount: 9 })
  })

  it('is empty when nothing was blanked, for a new result, or for racing', () => {
    expect(diffResult(current, { ...current, total_cards: 5, total_corners: 3 }, FOOTBALL, selections, summary)).toEqual([])
    expect(diffResult(null, { kind: 'participant', total_cards: 1 }, FOOTBALL, selections, summary)).toEqual([])
    expect(diffResult(raceDetail.current_result!.inputs, { kind: 'individual', position: 'PLACED' }, ['position'], [], raceDetail.summary)).toEqual([])
  })

  it('treats missing keys as blank', () => {
    const items = diffResult({ kind: 'participant', total_corners: 2 }, { kind: 'participant' }, ['total_corners'], selections, summary)
    expect(items.map((i) => i.field)).toEqual(['total_corners'])
  })
})

describe('mapServerError', () => {
  it('maps validation issues onto fields by their location', () => {
    const error = new ApiError(422, [
      { loc: ['body', 'result', 'participant', 'home_score'], msg: 'too small' },
      { loc: ['body', 'operator_name'], msg: 'required' },
    ])
    expect(mapServerError(error)).toEqual({ fields: { home_score: 'too small' }, general: ['required'] })
  })

  it('treats a domain error or other failure as general', () => {
    expect(mapServerError(new ApiError(422, 'fixture does not take: total_corners'))).toEqual({
      fields: {},
      general: ['fixture does not take: total_corners'],
    })
    expect(mapServerError('?')).toEqual({ fields: {}, general: ['Something went wrong'] })
  })
})

describe('labels', () => {
  const football = footballDetail.summary
  it('labels fields with real names', () => {
    expect(scoreUnit(football)).toBe('goals')
    expect(fieldLabel('score', football)).toBe('Final score')
    expect(fieldLabel('first_to_score', football)).toBe('First to score')
    expect(fieldLabel('total_cards', football)).toBe('Total cards')
    expect(fieldLabel('total_corners', football)).toBe('Total corners')
    expect(fieldLabel('runs_20_inns1', football)).toContain('1st innings')
    expect(fieldLabel('runs_20_inns2', football)).toContain('2nd innings')
    expect(fieldLabel('position', raceDetail.summary)).toBe('Desert Crown finished')
    expect(fieldLabel('position', { ...raceDetail.summary, runner: null })).toBe('Runner finished')
    expect(firstToScoreLabel('HOME', football)).toBe('Fulham')
    expect(firstToScoreLabel('AWAY', football)).toBe('Tottenham Hotspur')
    expect(firstToScoreLabel('NONE', football)).toBe('No goal')
    const anonymous = { ...football, home: null, away: null }
    expect(firstToScoreLabel('HOME', anonymous)).toBe('Home')
    expect(firstToScoreLabel('AWAY', anonymous)).toBe('Away')
  })

  it('does not repeat the market name in selection labels', () => {
    const [mo, cs, cards] = footballDetail.selections
    expect(selectionLabel(mo)).toBe('Match Odds · Home')
    expect(selectionLabel(cs)).toBe('Correct score · 2-4')
    expect(selectionLabel(cards)).toBe('Total cards · Over 1.5')
    expect(selectionLabel({ ...mo, market_name: 'Win', selection: 'Win' })).toBe('Win')
  })
})

describe('describeChanges', () => {
  const entry = { id: 1, fixture_id: 1, operator_name: 'Al', changed_at: '2026-01-01T00:00:00Z' }
  it('lists changed fields old → new', () => {
    expect(
      describeChanges({
        ...entry,
        action: 'UPDATE',
        old_inputs: { kind: 'participant', home_score: 1, away_score: 0, total_cards: 4 },
        new_inputs: { kind: 'participant', home_score: 1, away_score: 0, total_cards: null },
      }),
    ).toBe('cards: 4 → –')
    expect(
      describeChanges({ ...entry, action: 'RESOLVE', old_inputs: null, new_inputs: { kind: 'individual', position: 'WON' } }),
    ).toBe('position: – → WON')
  })

  it('handles clear and no-op entries', () => {
    expect(describeChanges({ ...entry, action: 'CLEAR', old_inputs: { total_cards: 1 }, new_inputs: null })).toBe('Result cleared')
    expect(describeChanges({ ...entry, action: 'UPDATE', old_inputs: { kind: 'x' }, new_inputs: null })).toBe('No change')
  })
})

describe('savedMessage', () => {
  it('summarises settled, pending and returned bets', () => {
    expect(savedMessage(footballResolved, 0)).toBe('Settled 24 bets · 6 pending')
    expect(savedMessage(footballResolved, 9)).toBe('Settled 24 bets · 6 pending · 9 returned to pending')
  })
})
