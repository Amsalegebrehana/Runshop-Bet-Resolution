import type { TraderPnl } from '../../api/types'
import { formatDateTime } from '../../utils/dates'
import { formatPence } from '../../utils/money'

export interface ChartData {
  /** Every distinct bet time across the traders shown, ascending. */
  times: Date[]
  /** One value per time per trader: cumulative P&L in pence as of that time (0 before their first bet). */
  series: { traderId: string; label: string; data: number[] }[]
}

/** Put each trader's cumulative series on one shared time axis, carrying the last value forward. */
export function buildChartData(traders: TraderPnl[]): ChartData {
  const stamps = [...new Set(traders.flatMap((t) => t.series.map((p) => p.bet_time)))].sort()
  const series = traders.map((t) => {
    let i = 0
    let value = 0
    const data = stamps.map((stamp) => {
      while (i < t.series.length && t.series[i].bet_time <= stamp) {
        value = t.series[i].cumulative_pnl_pence
        i += 1
      }
      return value
    })
    return { traderId: t.trader_id, label: t.trader_name, data }
  })
  return { times: stamps.map((s) => new Date(s)), series }
}

/** Chart formatters. The chart passes null for a missing point; we never produce one, but stay safe. */
export const formatTimeTick = (d: Date): string => formatDateTime(d.toISOString())
export const formatPenceTick = (v: number | null): string => formatPence(v ?? 0)
export const formatPencePoint = (v: number | null): string => formatPence(v ?? 0, { signed: true })
