import { Box } from '@mui/material'
import { formatPence } from '../utils/money'

/** Signed money: green for profit, red for loss. `null` renders a dash. */
export function Money({ pence }: { pence: number | null }) {
  if (pence === null) return <Box component="span" sx={{ color: 'text.disabled' }}>–</Box>
  const color = pence > 0 ? 'success.main' : pence < 0 ? 'error.main' : 'text.primary'
  return (
    <Box component="span" sx={{ color, fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>
      {formatPence(pence, { signed: true })}
    </Box>
  )
}
