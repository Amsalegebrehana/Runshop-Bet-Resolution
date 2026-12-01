import { Box, ListItemButton, Typography } from '@mui/material'
import type { FixtureSummary } from '../../api/types'
import { StatusChip } from '../../components/StatusChip'
import { formatDateTime } from '../../utils/dates'

interface Props {
  fixture: FixtureSummary
  selected: boolean
  onOpen: (id: number) => void
}

export function FixtureRow({ fixture, selected, onOpen }: Props) {
  const noBets = fixture.status === 'no_bets'
  return (
    <ListItemButton
      divider
      selected={selected}
      disabled={noBets}
      onClick={() => onOpen(fixture.fixture_id)}
      aria-label={fixture.display_name}
      sx={{ gap: 2 }}
    >
      <Typography sx={{ flex: 1, fontWeight: 500 }}>{fixture.display_name}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ width: 120 }}>
        {formatDateTime(fixture.start_time)}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ width: 110, textAlign: 'right' }}>
        {noBets ? '–' : `${fixture.settled_count}/${fixture.bet_count} settled`}
      </Typography>
      <Box sx={{ width: 90, textAlign: 'right' }}>
        <StatusChip status={fixture.status} />
      </Box>
    </ListItemButton>
  )
}
