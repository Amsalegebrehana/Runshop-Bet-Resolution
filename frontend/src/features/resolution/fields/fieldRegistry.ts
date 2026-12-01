import type { ComponentType } from 'react'
import type { InputField } from '../../../api/types'
import { makeCountField } from './CountField'
import { FirstToScoreField } from './FirstToScoreField'
import { RacePositionField } from './RacePositionField'
import { ScoreField } from './ScoreField'
import type { FieldProps } from './types'

/** One entry per operator input. Supporting a new market input means adding one entry here. */
export const FIELD_REGISTRY: Record<InputField, ComponentType<FieldProps>> = {
  score: ScoreField,
  first_to_score: FirstToScoreField,
  total_cards: makeCountField('total_cards'),
  total_corners: makeCountField('total_corners'),
  runs_20_inns1: makeCountField('runs_20_inns1'),
  runs_20_inns2: makeCountField('runs_20_inns2'),
  position: RacePositionField,
}
