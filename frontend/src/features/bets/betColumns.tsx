import type { GridColDef } from '@mui/x-data-grid'
import type { BetRow } from '../../api/types'
import { Money } from '../../components/Money'
import { StatusChip } from '../../components/StatusChip'
import { compareDecimalStrings } from '../../utils/decimal'
import { formatDateTime } from '../../utils/dates'
import { formatPence } from '../../utils/money'

export const betColumns: GridColDef<BetRow>[] = [
  { field: 'bet_id', headerName: 'Bet ID', type: 'number', width: 80 },
  {
    field: 'bet_time',
    headerName: 'Time',
    width: 130,
    valueFormatter: (value: string) => formatDateTime(value),
  },
  { field: 'trader_name', headerName: 'Trader', width: 100 },
  { field: 'fixture_name', headerName: 'Fixture', flex: 1, minWidth: 220 },
  { field: 'market_name', headerName: 'Market', width: 190 },
  { field: 'selection', headerName: 'Selection', width: 120 },
  { field: 'value', headerName: 'Value', width: 80, valueFormatter: (v: string | null) => v ?? '' },
  {
    field: 'stake_pence',
    headerName: 'Stake £',
    type: 'number',
    width: 110,
    valueFormatter: (value: number) => formatPence(value),
  },
  {
    // Kept as the API's decimal string: no float conversion, sorted digit by digit.
    field: 'price',
    headerName: 'Price',
    type: 'string',
    width: 80,
    align: 'right',
    headerAlign: 'right',
    sortComparator: compareDecimalStrings,
  },
  {
    field: 'status',
    headerName: 'Status',
    width: 100,
    renderCell: ({ row }) => <StatusChip status={row.status} />,
  },
  {
    field: 'pnl_pence',
    headerName: 'P&L £',
    type: 'number',
    width: 120,
    renderCell: ({ row }) => <Money pence={row.pnl_pence} />,
  },
]
