import type { CountKey } from '../formValues'
import { fieldLabel } from '../labels'
import { NumberInput } from './NumberInput'
import type { FieldProps } from './types'

export function makeCountField(name: CountKey) {
  return function CountField({ control, summary, disabled }: FieldProps) {
    return (
      <NumberInput
        name={name}
        label={fieldLabel(name, summary)}
        control={control}
        disabled={disabled}
        width={260}
      />
    )
  }
}
