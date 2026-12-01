import CloseIcon from '@mui/icons-material/Close'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Divider,
  Drawer,
  IconButton,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material'
import { useCallback, useState } from 'react'
import {
  useClearFixtureResult,
  useFixture,
  useFixtureHistory,
  useResolveFixture,
} from '../../api/queries'
import type { FixtureResult } from '../../api/types'
import { useAppState } from '../../app/appState'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { StatusChip } from '../../components/StatusChip'
import { formatDateTime } from '../../utils/dates'
import { SPORT_LABEL } from '../fixtures/sports'
import { HistoryList } from './HistoryList'
import { ResultForm } from './ResultForm'
import { savedMessage } from './savedMessage'
import { SelectionList } from './SelectionList'

interface Props {
  fixtureId: number | null
  onClose: () => void
}

export function FixtureDrawer({ fixtureId, onClose }: Props) {
  const { operatorName } = useAppState()
  const fixture = useFixture(fixtureId)
  const history = useFixtureHistory(fixtureId)
  const resolve = useResolveFixture(fixtureId ?? 0)
  const clear = useClearFixtureResult(fixtureId ?? 0)
  const [dirty, setDirty] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const close = () => {
    setDirty(false)
    setConfirmDiscard(false)
    onClose()
  }
  const requestClose = () => (dirty ? setConfirmDiscard(true) : close())

  const onSave = async (result: FixtureResult, returned: number) => {
    const detail = await resolve.mutateAsync({ operator_name: operatorName.trim(), result })
    setMessage(savedMessage(detail, returned))
  }
  const onClear = async () => {
    await clear.mutateAsync({ operator_name: operatorName.trim() })
    setMessage('Result cleared · all bets back to Pending')
  }
  const onDirtyChange = useCallback((value: boolean) => setDirty(value), [])

  let content
  if (fixture.isPending) {
    content = <LoadingState variant="spinner" />
  } else if (fixture.isError) {
    content = <ErrorState error={fixture.error} onRetry={() => void fixture.refetch()} />
  } else {
    const detail = fixture.data
    const { summary } = detail
    content = (
      <Stack spacing={3}>
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
            <StatusChip status={summary.status} />
            <Typography variant="body2" color="text.secondary">
              {SPORT_LABEL[summary.sport]} · {formatDateTime(summary.start_time)} ·{' '}
              {summary.settled_count}/{summary.bet_count} settled
            </Typography>
          </Stack>
          {detail.current_result && (
            <Typography variant="caption" color="text.secondary">
              Last saved by {detail.current_result.operator_name} on{' '}
              {formatDateTime(detail.current_result.updated_at)}
            </Typography>
          )}
        </Box>
        <section aria-label="Result">
          <Typography variant="overline" component="h3">
            Result
          </Typography>
          {detail.required_inputs.length === 0 ? (
            <Typography color="text.secondary">This fixture has no bets to settle.</Typography>
          ) : (
            <ResultForm
              key={detail.current_result?.updated_at ?? 'new'}
              detail={detail}
              operatorName={operatorName}
              onSave={onSave}
              onClear={onClear}
              onDirtyChange={onDirtyChange}
            />
          )}
        </section>
        <Divider />
        <section aria-label="Selections">
          <Typography variant="overline" component="h3">
            Selections
          </Typography>
          <SelectionList selections={detail.selections} />
        </section>
        <Accordion disableGutters variant="outlined">
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            History ({history.data?.length ?? 0})
          </AccordionSummary>
          <AccordionDetails>
            <HistoryList entries={history.data ?? []} />
          </AccordionDetails>
        </Accordion>
      </Stack>
    )
  }

  return (
    <>
      <Drawer
        anchor="right"
        open={fixtureId !== null}
        onClose={requestClose}
        slotProps={{ paper: { sx: { width: { xs: '100%', sm: 560 }, p: 3 } } }}
      >
        <Stack direction="row" sx={{ alignItems: 'flex-start', mb: 2 }}>
          <Typography variant="h6" component="h2" sx={{ flex: 1 }}>
            {fixture.data?.summary.display_name ?? 'Fixture'}
          </Typography>
          <IconButton aria-label="Close" onClick={requestClose}>
            <CloseIcon />
          </IconButton>
        </Stack>
        {content}
      </Drawer>
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard unsaved changes?"
        confirmLabel="Discard"
        destructive
        onConfirm={close}
        onCancel={() => setConfirmDiscard(false)}
      >
        The result you were editing has not been saved.
      </ConfirmDialog>
      <Snackbar
        open={message !== null}
        autoHideDuration={6000}
        onClose={() => setMessage(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Alert severity="success" variant="filled" onClose={() => setMessage(null)}>
          {message}
        </Alert>
      </Snackbar>
    </>
  )
}
