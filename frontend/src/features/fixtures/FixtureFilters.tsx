import SearchIcon from '@mui/icons-material/Search'
import { InputAdornment, Stack, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import type { FixtureListFilters } from '../../app/appState'

const STATUSES: { value: FixtureListFilters['status']; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'partial', label: 'Partial' },
  { value: 'resolved', label: 'Resolved' },
]

interface Props {
  filters: FixtureListFilters
  onChange: (filters: FixtureListFilters) => void
}

export function FixtureFilters({ filters, onChange }: Props) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
      <TextField
        placeholder="Search team, race or runner"
        value={filters.q}
        onChange={(e) => onChange({ ...filters, q: e.target.value })}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
          htmlInput: { 'aria-label': 'Search fixtures' },
        }}
        sx={{ minWidth: 300, bgcolor: 'background.paper' }}
      />
      <ToggleButtonGroup
        exclusive
        size="small"
        value={filters.status}
        onChange={(_, status: FixtureListFilters['status'] | null) => {
          if (status) onChange({ ...filters, status })
        }}
        aria-label="Filter by status"
      >
        {STATUSES.map((s) => (
          <ToggleButton key={s.value} value={s.value}>
            {s.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  )
}
