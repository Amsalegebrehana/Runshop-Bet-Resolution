import type { Control } from 'react-hook-form'
import type { FixtureSummary } from '../../../api/types'
import type { FormValues } from '../formValues'

export interface FieldProps {
  control: Control<FormValues>
  summary: FixtureSummary
  disabled: boolean
}
