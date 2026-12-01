import { TextField } from '@mui/material'
import { Controller, type Control } from 'react-hook-form'
import type { FormValues } from '../formValues'

type NumberKey = 'home_score' | 'away_score' | 'total_cards' | 'total_corners' | 'runs_20_inns1' | 'runs_20_inns2'

interface Props {
  name: NumberKey
  label: string
  control: Control<FormValues>
  disabled: boolean
  width?: number
}

/** A whole-number box for operator counts. Empty means "not known yet". */
export function NumberInput({ name, label, control, disabled, width = 140 }: Props) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          label={label}
          type="number"
          disabled={disabled}
          error={Boolean(fieldState.error)}
          helperText={fieldState.error?.message}
          slotProps={{ htmlInput: { min: 0, step: 1, inputMode: 'numeric' } }}
          sx={{ width }}
        />
      )}
    />
  )
}
