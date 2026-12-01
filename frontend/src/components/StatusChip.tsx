import { Chip, type ChipProps } from '@mui/material'
import type { BetStatus, FixtureStatus } from '../api/types'

type Status = FixtureStatus | BetStatus

const STYLE: Record<Status, { label: string; color: ChipProps['color']; variant?: 'outlined' }> = {
  no_bets: { label: 'No bets', color: 'default', variant: 'outlined' },
  pending: { label: 'Pending', color: 'default' },
  partial: { label: 'Partial', color: 'warning' },
  resolved: { label: 'Resolved', color: 'success' },
  PENDING: { label: 'Pending', color: 'default' },
  WON: { label: 'Won', color: 'success' },
  LOST: { label: 'Lost', color: 'error' },
}

export function StatusChip({ status }: { status: Status }) {
  const style = STYLE[status]
  return <Chip size="small" label={style.label} color={style.color} variant={style.variant} />
}
