import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CRICKET_ID, FOOTBALL_ID } from '../../test/data'
import { renderApp } from '../../test/render'
import { failWith, requests } from '../../test/server'

const fixtureCalls = () => requests.filter((r) => r.path === '/fixtures')

describe('FixturesPage', () => {
  it('groups fixtures by sport with counts and statuses', async () => {
    renderApp('/fixtures')
    const football = await screen.findByRole('region', { name: 'Football' })
    expect(within(football).getByText('Football (1)')).toBeInTheDocument()
    expect(within(football).getByText('0/30 settled')).toBeInTheDocument()
    expect(within(football).getByText('Pending')).toBeInTheDocument()
    const cricket = screen.getByRole('region', { name: 'Cricket' })
    expect(within(cricket).getByText('Partial')).toBeInTheDocument()
    const racing = screen.getByRole('region', { name: 'Horse racing' })
    expect(within(racing).getByText('Horse racing (2)')).toBeInTheDocument()
    expect(within(racing).getByText('Resolved')).toBeInTheDocument()
    const rows = within(racing).getAllByRole('button').slice(1)
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      'Melbourne Cup R1 – Verry Elleegant',
      'Epsom Derby R1 – Desert Crown',
    ])
  })

  it('shows fixtures without bets greyed out and not clickable', async () => {
    renderApp('/fixtures')
    const row = await screen.findByRole('button', { name: 'Melbourne Cup R1 – Verry Elleegant' })
    expect(row).toHaveAttribute('aria-disabled', 'true')
    expect(within(row).getByText('No bets')).toBeInTheDocument()
    expect(within(row).getByText('–')).toBeInTheDocument()
  })

  it('filters by status on the server', async () => {
    const { user } = renderApp('/fixtures')
    await screen.findByRole('region', { name: 'Football' })
    await user.click(screen.getByRole('button', { name: 'Partial' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Football' })).not.toBeInTheDocument())
    expect(screen.getByRole('region', { name: 'Cricket' })).toBeInTheDocument()
    expect(fixtureCalls().at(-1)?.search).toBe('?status=partial')
    // pressing the selected status again keeps it selected
    await user.click(screen.getByRole('button', { name: 'Partial' }))
    expect(screen.getByRole('button', { name: 'Partial' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('searches by name, and offers a reset when nothing matches', async () => {
    const { user } = renderApp('/fixtures')
    await screen.findByRole('region', { name: 'Football' })
    await user.type(screen.getByRole('textbox', { name: 'Search fixtures' }), 'zzz')
    expect(await screen.findByText('No fixtures match')).toBeInTheDocument()
    expect(fixtureCalls().at(-1)?.search).toBe('?q=zzz')
    await user.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(await screen.findByRole('region', { name: 'Football' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Search fixtures' })).toHaveValue('')
  })

  it('collapses and expands a sport group', async () => {
    const { user } = renderApp('/fixtures')
    const header = await screen.findByRole('button', { name: 'Cricket (1)' })
    expect(header).toHaveAttribute('aria-expanded', 'true')
    await user.click(header)
    expect(header).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Yorkshire v Surrey' })).not.toBeInTheDocument())
    await user.click(header)
    expect(await screen.findByRole('button', { name: 'Yorkshire v Surrey' })).toBeInTheDocument()
  })

  it('opens the drawer from a row and puts the fixture in the URL', async () => {
    const { user, router } = renderApp('/fixtures')
    await user.click(await screen.findByRole('button', { name: 'Yorkshire v Surrey' }))
    expect(router.state.location.search).toBe(`?fixture=${CRICKET_ID}`)
    expect(await screen.findByRole('form', { name: 'Result form' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(router.state.location.search).toBe(''))
  })

  it('opens the drawer straight from a shared link', async () => {
    renderApp(`/fixtures?fixture=${FOOTBALL_ID}`)
    expect(await screen.findByRole('heading', { name: 'Fulham v Tottenham Hotspur', level: 2 })).toBeInTheDocument()
  })

  it('shows an error with a working Retry', async () => {
    failWith('get', '/fixtures', 500, { detail: 'database on fire' })
    const { user } = renderApp('/fixtures')
    expect(await screen.findByText(/database on fire/)).toBeInTheDocument()
    const { server } = await import('../../test/server')
    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('region', { name: 'Football' })).toBeInTheDocument()
  })
})
