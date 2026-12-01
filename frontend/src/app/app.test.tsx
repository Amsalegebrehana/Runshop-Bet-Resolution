import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp, renderWithProviders } from '../test/render'
import { OPERATOR_KEY, useAppState } from './appState'
import { createQueryClient } from './queryClient'

describe('navigation', () => {
  it('redirects / and unknown paths to Fixtures', async () => {
    const { router } = renderApp('/')
    expect(await screen.findByRole('heading', { name: 'Fixtures' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/fixtures')
    await router.navigate('/nowhere')
    await waitFor(() => expect(router.state.location.pathname).toBe('/fixtures'))
  })

  it('tabs switch screens and show which one is active', async () => {
    const { user } = renderApp('/fixtures')
    expect(screen.getByRole('tab', { name: 'Fixtures' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('tab', { name: 'Trader P&L' }))
    expect(await screen.findByRole('heading', { name: 'Trader P&L' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Trader P&L' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('tab', { name: 'Bets' }))
    expect(await screen.findByRole('heading', { name: 'Bets' })).toBeInTheDocument()
  })
})

describe('operator name', () => {
  afterEach(() => vi.restoreAllMocks())

  it('is saved to sessionStorage, trimmed on blur, and removed when emptied', async () => {
    const { user } = renderApp('/fixtures')
    const field = screen.getByRole('textbox', { name: 'Operator name' })
    await user.type(field, '  Eve  ')
    await user.tab()
    expect(field).toHaveValue('Eve')
    expect(window.sessionStorage.getItem(OPERATOR_KEY)).toBe('Eve')
    await user.clear(field)
    expect(window.sessionStorage.getItem(OPERATOR_KEY)).toBeNull()
  })

  it('still works in memory when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { user } = renderApp('/fixtures')
    const field = screen.getByRole('textbox', { name: 'Operator name' })
    expect(field).toHaveValue('')
    await user.type(field, 'Fay')
    expect(field).toHaveValue('Fay')
  })
})

describe('AppStateContext', () => {
  it('throws a clear error outside the provider', () => {
    function Orphan() {
      useAppState()
      return null
    }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Orphan />)).toThrow('useAppState must be used inside AppStateProvider')
  })

  it('provides state inside the provider', () => {
    function Name() {
      return <span>{useAppState().operatorName || 'none'}</span>
    }
    renderWithProviders(<Name />)
    expect(screen.getByText('none')).toBeInTheDocument()
  })
})

describe('createQueryClient', () => {
  it('does not refetch on window focus', () => {
    expect(createQueryClient().getDefaultOptions().queries?.refetchOnWindowFocus).toBe(false)
  })
})
