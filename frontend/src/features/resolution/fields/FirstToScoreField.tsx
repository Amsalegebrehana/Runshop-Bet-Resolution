import type { FirstToScore } from '../../../api/types'
import { fieldLabel, firstToScoreLabel } from '../labels'
import { ChoiceField } from './ChoiceField'
import type { FieldProps } from './types'

const VALUES: FirstToScore[] = ['HOME', 'AWAY', 'NONE']

export function FirstToScoreField({ control, summary, disabled }: FieldProps) {
  return (
    <ChoiceField
      name="first_to_score"
      label={fieldLabel('first_to_score', summary)}
      options={VALUES.map((value) => ({ value, label: firstToScoreLabel(value, summary) }))}
      control={control}
      disabled={disabled}
      clearable
    />
  )
}
