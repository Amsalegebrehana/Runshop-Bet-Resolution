import { Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material'
import type { TraderPnl } from '../../api/types'
import { Money } from '../../components/Money'

interface Props {
  traders: TraderPnl[]
  selectedId: string | null
  onSelect: (traderId: string) => void
}

export function PnlSummaryTable({ traders, selectedId, onSelect }: Props) {
  const total = traders.reduce((n, t) => n + t.total_pnl_pence, 0)
  return (
    <Table size="small" aria-label="Trader P&L summary">
      <TableHead>
        <TableRow>
          <TableCell>Trader</TableCell>
          <TableCell align="right">Settled</TableCell>
          <TableCell align="right">Pending</TableCell>
          <TableCell align="right">Total P&amp;L</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {traders.map((t) => (
          <TableRow
            key={t.trader_id}
            hover
            selected={t.trader_id === selectedId}
            onClick={() => onSelect(t.trader_id)}
            sx={{ cursor: 'pointer' }}
          >
            <TableCell>{t.trader_name}</TableCell>
            <TableCell align="right">{t.settled_count}</TableCell>
            <TableCell align="right">{t.pending_count}</TableCell>
            <TableCell align="right">
              <Money pence={t.total_pnl_pence} />
            </TableCell>
          </TableRow>
        ))}
        <TableRow>
          <TableCell sx={{ fontWeight: 600 }}>All traders</TableCell>
          <TableCell align="right">{traders.reduce((n, t) => n + t.settled_count, 0)}</TableCell>
          <TableCell align="right">{traders.reduce((n, t) => n + t.pending_count, 0)}</TableCell>
          <TableCell align="right" data-testid="pnl-grand-total">
            <Money pence={total} />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}
