import { LineChart } from '@mui/x-charts/LineChart'
import type { TraderPnl } from '../../api/types'
import { buildChartData, formatPencePoint, formatPenceTick, formatTimeTick } from './chartData'

export function PnlChart({ traders }: { traders: TraderPnl[] }) {
  const { times, series } = buildChartData(traders)
  if (times.length === 0) return null
  return (
    <LineChart
      height={380}
      xAxis={[{ data: times, scaleType: 'time', valueFormatter: formatTimeTick }]}
      yAxis={[{ valueFormatter: formatPenceTick, width: 90 }]}
      series={series.map((s) => ({
        id: s.traderId,
        label: s.label,
        data: s.data,
        curve: 'stepAfter' as const,
        showMark: false,
        valueFormatter: formatPencePoint,
      }))}
    />
  )
}
