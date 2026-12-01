import { Paper, Typography } from '@mui/material'
import { DataGrid } from '@mui/x-data-grid'
import { useBets, useFixtures, useMarkets, useTraders } from '../../api/queries'
import { useAppState } from '../../app/appState'
import { ErrorState } from '../../components/ErrorState'
import { betColumns } from './betColumns'
import { BetFilters } from './BetFilters'

export function BetsPage() {
  const { betFilters, setBetFilters } = useAppState()
  const bets = useBets(betFilters)
  const traders = useTraders()
  const fixtures = useFixtures({})
  const markets = useMarkets()

  return (
    <>
      <Typography variant="h5" component="h2" gutterBottom>
        Bets
      </Typography>
      <BetFilters
        filters={betFilters}
        traders={traders.data ?? []}
        fixtures={fixtures.data ?? []}
        markets={markets.data ?? []}
        onChange={setBetFilters}
      />
      {bets.isError ? (
        <ErrorState error={bets.error} onRetry={() => void bets.refetch()} />
      ) : (
        <Paper variant="outlined">
          <DataGrid
            aria-label="Bets"
            rows={bets.data ?? []}
            columns={betColumns}
            getRowId={(row) => row.bet_id}
            loading={bets.isPending || bets.isPlaceholderData}
            initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
            pageSizeOptions={[25, 50, 100]}
            disableRowSelectionOnClick
            disableVirtualization
            density="compact"
            autoHeight
          />
        </Paper>
      )}
    </>
  )
}
