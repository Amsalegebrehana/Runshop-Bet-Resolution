import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/render'
import { failWith, requests, server } from '../../test/server'

const betCalls = () => requests.filter((r) => r.path === '/bets')

async function rows() {
  const grid = await screen.findByRole('grid', { name: 'Bets' })
  await waitFor(() => expect(within(grid).getAllByRole('row').length).toBeGreaterThan(1))
  return within(grid).getAllByRole('row').slice(1)
}

async function choose(user: ReturnType<typeof renderApp>['user'], label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }))
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('BetsPage', () => {
  it('renders outcomes, signed £ P&L and prices exactly as sent', async () => {
    renderApp('/bets')
    const [won, lost, pending] = await rows()
    expect(within(won).getByText('Frank')).toBeInTheDocument()
    expect(within(won).getByText('Won')).toBeInTheDocument()
    expect(within(won).getByText('+£492.80')).toBeInTheDocument()
    expect(within(won).getByText('£448.00')).toBeInTheDocument()
    expect(within(won).getByText('2.10')).toBeInTheDocument() // not "2.1"
    expect(within(won).getByText('25 May, 16:27')).toBeInTheDocument()
    expect(within(lost).getByText('Lost')).toBeInTheDocument()
    expect(within(lost).getByText('-£10.00')).toBeInTheDocument()
    expect(within(pending).getByText('Pending')).toBeInTheDocument()
    expect(within(pending).getByText('1.5')).toBeInTheDocument()
    expect(within(pending).getByText('–')).toBeInTheDocument()
  })

  it('sends filters to the API as query params and resets them', async () => {
    const { user } = renderApp('/bets')
    await rows()
    await choose(user, 'Trader', 'Alice')
    await waitFor(() => expect(betCalls().at(-1)?.search).toBe('?trader_id=t-alice'))
    await choose(user, 'Status', 'Lost')
    await waitFor(() => expect(betCalls().at(-1)?.search).toBe('?trader_id=t-alice&status=LOST'))
    await choose(user, 'Market', 'Win')
    await choose(user, 'Fixture', 'Epsom Derby R1 – Desert Crown')
    await waitFor(() =>
      expect(betCalls().at(-1)?.search).toBe('?trader_id=t-alice&status=LOST&market_id=1&fixture_id=2718302'),
    )
    // fixtures without bets aren't offered
    await user.click(screen.getByRole('combobox', { name: 'Fixture' }))
    expect(screen.queryByRole('option', { name: /Melbourne Cup/ })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('option', { name: 'All fixtures' }))
    await choose(user, 'Trader', 'All traders')
    await choose(user, 'Market', 'All markets')
    await choose(user, 'Status', 'All statuses')
    await waitFor(() => expect(betCalls().at(-1)?.search).toBe(''))
    await choose(user, 'Status', 'Won')
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(betCalls().at(-1)?.search).toBe(''))
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('All statuses')
  })

  it('keeps filters when switching tabs', async () => {
    const { user } = renderApp('/bets')
    await rows()
    await choose(user, 'Status', 'Pending')
    await user.click(screen.getByRole('tab', { name: 'Fixtures' }))
    await user.click(await screen.findByRole('tab', { name: 'Bets' }))
    expect(await screen.findByRole('combobox', { name: 'Status' })).toHaveTextContent('Pending')
  })

  it('shows an error with Retry', async () => {
    failWith('get', '/bets', 503, { detail: 'down' })
    const { user } = renderApp('/bets')
    expect(await screen.findByText(/down/)).toBeInTheDocument()
    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect((await rows()).length).toBe(3)
  })
})
