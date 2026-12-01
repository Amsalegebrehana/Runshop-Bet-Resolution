import { List, ListItem, ListItemText, Typography } from '@mui/material'
import type { FixtureSummary } from '../../api/types'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import type { UnsettleItem } from './diffResult'
import { fieldLabel, selectionLabel } from './labels'

interface Props {
  items: UnsettleItem[]
  summary: FixtureSummary
  onConfirm: () => void
  onCancel: () => void
}

export function UnsettleConfirmDialog({ items, summary, onConfirm, onCancel }: Props) {
  return (
    <ConfirmDialog
      open={items.length > 0}
      title="Return bets to Pending?"
      confirmLabel="Continue"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <List dense disablePadding>
        {items.map((item) => (
          <ListItem key={item.field} disableGutters>
            <ListItemText
              primary={`${fieldLabel(item.field, summary)} was ${item.previous} and is now empty.`}
              secondary={`${item.betCount} bets on ${item.selections.map(selectionLabel).join(', ')} will go back to Pending.`}
            />
          </ListItem>
        ))}
      </List>
      <Typography variant="body2" sx={{ mt: 1 }}>
        Continue?
      </Typography>
    </ConfirmDialog>
  )
}
