import { List, ListItem, ListItemText, Typography } from '@mui/material'
import type { HistoryEntry } from '../../api/types'
import { formatDateTime } from '../../utils/dates'
import { describeChanges } from './describeChanges'

export function HistoryList({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No changes yet.
      </Typography>
    )
  }
  return (
    <List dense disablePadding aria-label="History">
      {[...entries].reverse().map((entry) => (
        <ListItem key={entry.id} disableGutters divider>
          <ListItemText
            primary={`${formatDateTime(entry.changed_at)} · ${entry.operator_name} · ${entry.action}`}
            secondary={describeChanges(entry)}
          />
        </ListItem>
      ))}
    </List>
  )
}
