import { List, ListItem, ListItemText } from '@mui/material'
import type { BetStatus, SelectionView } from '../../api/types'
import { StatusChip } from '../../components/StatusChip'
import { selectionLabel } from './labels'

function status(s: SelectionView): BetStatus | 'no_bets' {
  if (s.bet_count === 0) return 'no_bets'
  if (s.pending_count > 0) return 'PENDING'
  return s.won_count > 0 ? 'WON' : 'LOST'
}

export function SelectionList({ selections }: { selections: SelectionView[] }) {
  return (
    <List dense disablePadding aria-label="Selections">
      {selections.map((s) => (
        <ListItem
          key={s.selection_id}
          divider
          disableGutters
          secondaryAction={<StatusChip status={status(s)} />}
        >
          <ListItemText
            primary={selectionLabel(s)}
            secondary={`${s.bet_count} bets · min price ${s.bottom_price}`}
          />
        </ListItem>
      ))}
    </List>
  )
}
