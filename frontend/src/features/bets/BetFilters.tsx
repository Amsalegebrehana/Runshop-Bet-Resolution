import { Button, MenuItem, Stack, TextField } from '@mui/material'
import type { BetFilters as Filters, BetStatus, FixtureSummary, Market, Trader } from '../../api/types'

interface Props {
  filters: Filters
  traders: Trader[]
  fixtures: FixtureSummary[]
  markets: Market[]
  onChange: (filters: Filters) => void
}

const ANY = ''

export function BetFilters({ filters, traders, fixtures, markets, onChange }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  const select = { minWidth: 170, bgcolor: 'background.paper' }
  const showAll = { select: { displayEmpty: true }, inputLabel: { shrink: true } }
  return (
    <Stack direction="row" spacing={2} useFlexGap sx={{ mb: 2, flexWrap: 'wrap' }}>
      <TextField
        select
        slotProps={showAll}
        label="Trader"
        value={filters.trader_id ?? ANY}
        onChange={(e) => set({ trader_id: e.target.value || undefined })}
        sx={select}
      >
        <MenuItem value={ANY}>All traders</MenuItem>
        {traders.map((t) => (
          <MenuItem key={t.trader_id} value={t.trader_id}>
            {t.name}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        slotProps={showAll}
        label="Fixture"
        value={filters.fixture_id ?? ANY}
        onChange={(e) => set({ fixture_id: Number(e.target.value) || undefined })}
        sx={{ ...select, minWidth: 280 }}
      >
        <MenuItem value={ANY}>All fixtures</MenuItem>
        {fixtures
          .filter((f) => f.bet_count > 0)
          .map((f) => (
            <MenuItem key={f.fixture_id} value={f.fixture_id}>
              {f.display_name}
            </MenuItem>
          ))}
      </TextField>
      <TextField
        select
        slotProps={showAll}
        label="Market"
        value={filters.market_id ?? ANY}
        onChange={(e) => set({ market_id: Number(e.target.value) || undefined })}
        sx={select}
      >
        <MenuItem value={ANY}>All markets</MenuItem>
        {markets.map((m) => (
          <MenuItem key={m.market_id} value={m.market_id}>
            {m.name}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        slotProps={showAll}
        label="Status"
        value={filters.status ?? ANY}
        onChange={(e) => set({ status: (e.target.value as BetStatus) || undefined })}
        sx={select}
      >
        <MenuItem value={ANY}>All statuses</MenuItem>
        <MenuItem value="PENDING">Pending</MenuItem>
        <MenuItem value="WON">Won</MenuItem>
        <MenuItem value="LOST">Lost</MenuItem>
      </TextField>
      <Button onClick={() => onChange({})}>Reset</Button>
    </Stack>
  )
}
