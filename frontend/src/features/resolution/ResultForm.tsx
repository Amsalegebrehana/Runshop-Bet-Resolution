import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import type { FixtureDetail, FixtureResult } from '../../api/types'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { OperatorField } from '../../components/OperatorField'
import { buildResultSchema } from './buildResultSchema'
import { diffResult, type UnsettleItem } from './diffResult'
import { FIELD_REGISTRY } from './fields/fieldRegistry'
import { fromResult, type FormValues } from './formValues'
import { mapServerError } from './serverErrors'
import { toPayload } from './toPayload'
import { UnsettleConfirmDialog } from './UnsettleConfirmDialog'

interface Props {
  detail: FixtureDetail
  operatorName: string
  onSave: (result: FixtureResult, returnedToPending: number) => Promise<void>
  onClear: () => Promise<void>
  onDirtyChange: (dirty: boolean) => void
}

export function ResultForm({ detail, operatorName, onSave, onClear, onDirtyChange }: Props) {
  const { summary, required_inputs: required, current_result: current, selections } = detail
  const schema = useMemo(() => buildResultSchema(required), [required])
  const form = useForm<FormValues>({
    defaultValues: fromResult(current?.inputs),
    resolver: zodResolver(schema),
    mode: 'onChange',
  })
  const { isDirty, isValid, isSubmitting } = form.formState
  const [unsettle, setUnsettle] = useState<{ payload: FixtureResult; items: UnsettleItem[] } | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange])

  const run = async (action: () => Promise<void>) => {
    setErrors([])
    setBusy(true)
    try {
      await action()
    } catch (error) {
      const mapped = mapServerError(error)
      for (const [key, message] of Object.entries(mapped.fields)) {
        form.setError(key as keyof FormValues, { type: 'server', message })
      }
      setErrors(mapped.general)
    } finally {
      setBusy(false)
    }
  }

  const submit = form.handleSubmit(async (values) => {
    const payload = toPayload(values, required, summary.kind)
    const items = diffResult(current?.inputs, payload, required, selections, summary)
    if (items.length > 0) {
      setUnsettle({ payload, items })
      return
    }
    await run(() => onSave(payload, 0))
  })

  const confirmUnsettle = () => {
    const pending = unsettle!
    setUnsettle(null)
    const returned = pending.items.reduce((n, item) => n + item.betCount, 0)
    void run(() => onSave(pending.payload, returned))
  }

  const confirmClearResult = () => {
    setConfirmClear(false)
    void run(onClear)
  }

  const working = busy || isSubmitting
  const noOperator = operatorName.trim() === ''
  // Once shown, keep the prompt mounted so its input isn't removed mid-typing.
  const [askOperator, setAskOperator] = useState(noOperator)
  if (noOperator && !askOperator) setAskOperator(true)

  return (
    <Box component="form" onSubmit={submit} noValidate aria-label="Result form">
      {errors.map((message) => (
        <Alert key={message} severity="error" sx={{ mb: 2 }}>
          {message}
        </Alert>
      ))}
      <Stack spacing={2.5}>
        {required.map((field) => {
          const Field = FIELD_REGISTRY[field]
          return <Field key={field} control={form.control} summary={summary} disabled={working} />
        })}
      </Stack>
      {askOperator && (
        <Alert severity={noOperator ? 'info' : 'success'} sx={{ mt: 2 }}>
          <Stack spacing={1}>
            <span>
              {noOperator
                ? 'Enter your name to save or clear results.'
                : 'Results are recorded under this name.'}
            </span>
            <OperatorField />
          </Stack>
        </Alert>
      )}
      <Stack direction="row" spacing={2} sx={{ mt: 3, alignItems: 'center' }}>
        <Button
          type="submit"
          variant="contained"
          disabled={!isDirty || !isValid || noOperator || working}
        >
          Save result
        </Button>
        {!noOperator && (
          <Typography variant="body2" color="text.secondary">
            Saving as <strong>{operatorName}</strong>
          </Typography>
        )}
        <Box sx={{ flex: 1 }} />
        {current && (
          <Button
            color="error"
            disabled={noOperator || working}
            onClick={() => setConfirmClear(true)}
          >
            Clear result
          </Button>
        )}
      </Stack>

      <UnsettleConfirmDialog
        items={unsettle?.items ?? []}
        summary={summary}
        onConfirm={confirmUnsettle}
        onCancel={() => setUnsettle(null)}
      />
      <ConfirmDialog
        open={confirmClear}
        title="Clear this result?"
        confirmLabel="Clear result"
        destructive
        onConfirm={confirmClearResult}
        onCancel={() => setConfirmClear(false)}
      >
        All {summary.settled_count} settled bets on {summary.display_name} will go back to Pending.
        The change is recorded in the history.
      </ConfirmDialog>
    </Box>
  )
}
