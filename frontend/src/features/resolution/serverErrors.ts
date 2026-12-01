import { ApiError } from '../../api/apiClient'
import { FORM_KEYS, type FormValues } from './formValues'

export interface MappedErrors {
  fields: Partial<Record<keyof FormValues, string>>
  general: string[]
}

/** Map an API error onto form fields where possible; everything else is a general message. */
export function mapServerError(error: unknown): MappedErrors {
  const mapped: MappedErrors = { fields: {}, general: [] }
  if (error instanceof ApiError && Array.isArray(error.detail)) {
    for (const issue of error.detail) {
      const key = [...issue.loc]
        .reverse()
        .find((part): part is keyof FormValues => (FORM_KEYS as readonly unknown[]).includes(part))
      if (key) mapped.fields[key] = issue.msg
      else mapped.general.push(issue.msg)
    }
    return mapped
  }
  mapped.general.push(error instanceof Error ? error.message : 'Something went wrong')
  return mapped
}
