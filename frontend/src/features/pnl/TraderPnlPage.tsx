import { Alert, Button, Paper, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { useTraderPnl } from '../../api/queries'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { PnlChart } from './PnlChart'
import { PnlSummaryTable } from './PnlSummaryTable'

export function TraderPnlPage() {
  const pnl = useTraderPnl()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  let body
  if (pnl.isPending) {
    body = <LoadingState />
  } else if (pnl.isError) {
    body = <ErrorState error={pnl.error} onRetry={() => void pnl.refetch()} />
  } else {
    const traders = pnl.data
    const shown = selectedId
      ? traders.filter((t) => t.trader_id === selectedId)
      : traders.filter((t) => t.settled_count > 0)
    const hasSettled = traders.some((t) => t.settled_count > 0)
    body = (
      <Stack spacing={3}>
        <Paper variant="outlined">
          <PnlSummaryTable
            traders={traders}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
          />
        </Paper>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
            <Typography variant="subtitle1" sx={{ flex: 1 }}>
              Cumulative P&amp;L{selectedId ? ` · ${shown[0]?.trader_name}` : ' · all traders'}
            </Typography>
            {selectedId && <Button onClick={() => setSelectedId(null)}>Show all traders</Button>}
          </Stack>
          {hasSettled ? (
            <PnlChart traders={shown} />
          ) : (
            <Alert severity="info">No bets are settled yet. Resolve a fixture to see P&amp;L.</Alert>
          )}
        </Paper>
      </Stack>
    )
  }

  return (
    <>
      <Typography variant="h5" component="h2" gutterBottom>
        Trader P&amp;L
      </Typography>
      {body}
    </>
  )
}
