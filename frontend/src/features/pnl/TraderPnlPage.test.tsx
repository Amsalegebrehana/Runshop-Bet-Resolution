import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { API_URL } from '../../api/apiClient'
import { traderPnl } from '../../test/data'
import { renderApp } from '../../test/render'
import { failWith, server } from '../../test/server'

describe('TraderPnlPage', () => {
  it('summary table totals match the series', async () => {
    renderApp('/pnl')
    const table = await screen.findByRole('table', { name: 'Trader P&L summary' })
    const [, alice, frank, zed, total] = within(table).getAllByRole('row')
    expect(alice).toHaveTextContent('Alice21+£15.00')
    expect(frank).toHaveTextContent('Frank13-£44.00')
    expect(zed).toHaveTextContent('Zed00£0.00')
    expect(total).toHaveTextContent('All traders34-£29.00')
    for (const t of traderPnl) {
      const last = t.series.at(-1)?.cumulative_pnl_pence ?? 0
      expect(last).toBe(t.total_pnl_pence)
    }
    expect(screen.getByText('Cumulative P&L · all traders')).toBeInTheDocument()
  })

  it('clicking a trader shows that trader alone, and again shows everyone', async () => {
    const { user } = renderApp('/pnl')
    const table = await screen.findByRole('table', { name: 'Trader P&L summary' })
    await user.click(within(table).getByText('Frank'))
    expect(screen.getByText('Cumulative P&L · Frank')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show all traders' }))
    expect(screen.getByText('Cumulative P&L · all traders')).toBeInTheDocument()
    await user.click(within(table).getByText('Alice'))
    await user.click(within(table).getByText('Alice'))
    expect(screen.getByText('Cumulative P&L · all traders')).toBeInTheDocument()
    // a trader with nothing settled draws no chart
    await user.click(within(table).getByText('Zed'))
    expect(screen.getByText('Cumulative P&L · Zed')).toBeInTheDocument()
  })

  it('explains an empty chart when nothing is settled', async () => {
    server.use(
      http.get(`${API_URL}/traders/pnl`, () =>
        HttpResponse.json([{ ...traderPnl[2], trader_id: 't-x', trader_name: 'X' }]),
      ),
    )
    renderApp('/pnl')
    expect(await screen.findByText(/No bets are settled yet/)).toBeInTheDocument()
  })

  it('shows an error with Retry', async () => {
    failWith('get', '/traders/pnl', 500, { detail: 'nope' })
    const { user } = renderApp('/pnl')
    expect(await screen.findByText(/nope/)).toBeInTheDocument()
    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('table', { name: 'Trader P&L summary' })).toBeInTheDocument()
  })
})
