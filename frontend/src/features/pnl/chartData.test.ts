import { describe, expect, it } from 'vitest'
import { traderPnl } from '../../test/data'
import { buildChartData, formatPencePoint, formatPenceTick, formatTimeTick } from './chartData'

describe('buildChartData', () => {
  it('puts every trader on one time axis, carrying the last cumulative value forward', () => {
    const { times, series } = buildChartData(traderPnl)
    expect(times.map((t) => t.toISOString())).toEqual([
      '2023-05-25T15:27:00.000Z',
      '2023-05-26T10:00:00.000Z',
      '2023-05-27T22:15:00.000Z',
    ])
    expect(series).toEqual([
      { traderId: 't-alice', label: 'Alice', data: [0, 2500, 1500] },
      { traderId: 't-frank', label: 'Frank', data: [-4400, -4400, -4400] },
      { traderId: 't-zed', label: 'Zed', data: [0, 0, 0] },
    ])
  })

  it('applies several bets at the same time together', () => {
    const t = '2023-05-26T10:00:00Z'
    const { series } = buildChartData([
      {
        ...traderPnl[0],
        series: [
          { bet_id: 1, bet_time: t, pnl_pence: 100, cumulative_pnl_pence: 100 },
          { bet_id: 2, bet_time: t, pnl_pence: 50, cumulative_pnl_pence: 150 },
        ],
      },
    ])
    expect(series[0].data).toEqual([150])
  })

  it('is empty with no settled bets', () => {
    expect(buildChartData([])).toEqual({ times: [], series: [] })
  })
})

describe('chart formatters', () => {
  it('format axis ticks and points as UK time and £', () => {
    expect(formatTimeTick(new Date('2023-05-28T18:00:00Z'))).toBe('28 May, 19:00')
    expect(formatPenceTick(-250000)).toBe('-£2,500.00')
    expect(formatPenceTick(null)).toBe('£0.00')
    expect(formatPencePoint(1500)).toBe('+£15.00')
    expect(formatPencePoint(null)).toBe('£0.00')
  })
})
