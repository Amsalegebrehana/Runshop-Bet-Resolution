import { fieldLabel } from '../labels'
import { ChoiceField } from './ChoiceField'
import type { FieldProps } from './types'

const OPTIONS = [
  { value: 'WON', label: 'Won' },
  { value: 'PLACED', label: 'Placed (2nd–3rd)' },
  { value: 'UNPLACED', label: 'Unplaced' },
]

export function RacePositionField({ control, summary, disabled }: FieldProps) {
  return (
    <ChoiceField
      name="position"
      label={fieldLabel('position', summary)}
      options={OPTIONS}
      control={control}
      disabled={disabled}
      clearable={false}
    />
  )
}
