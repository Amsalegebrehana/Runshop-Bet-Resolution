import { FormControl, FormHelperText, FormLabel, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { Controller, type Control } from 'react-hook-form'
import type { FormValues } from '../formValues'

interface Props {
  name: 'first_to_score' | 'position'
  label: string
  options: { value: string; label: string }[]
  control: Control<FormValues>
  disabled: boolean
  /** Whether pressing the selected option again clears it back to "not known". */
  clearable: boolean
}

export function ChoiceField({ name, label, options, control, disabled, clearable }: Props) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <FormControl error={Boolean(fieldState.error)}>
          <FormLabel sx={{ mb: 0.5, fontSize: 14 }}>{label}</FormLabel>
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={field.value}
            disabled={disabled}
            aria-label={label}
            onChange={(_, value: string | null) => {
              if (value !== null) field.onChange(value)
              else if (clearable) field.onChange('')
            }}
          >
            {options.map((o) => (
              <ToggleButton key={o.value} value={o.value}>
                {o.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          {fieldState.error && <FormHelperText>{fieldState.error.message}</FormHelperText>}
        </FormControl>
      )}
    />
  )
}
