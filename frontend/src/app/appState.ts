import { createContext, useContext } from 'react'
import type { BetFilters, FixtureStatus, Sport } from '../api/types'

export const OPERATOR_KEY = 'runshop.operatorName'

export interface FixtureListFilters {
  q: string
  status: FixtureStatus | 'all'
  collapsed: Sport[]
}

export const DEFAULT_FIXTURE_FILTERS: FixtureListFilters = { q: '', status: 'all', collapsed: [] }

export interface AppState {
  operatorName: string
  setOperatorName: (name: string) => void
  fixtureFilters: FixtureListFilters
  setFixtureFilters: (filters: FixtureListFilters) => void
  betFilters: BetFilters
  setBetFilters: (filters: BetFilters) => void
}

export const AppStateContext = createContext<AppState | null>(null)

export function useAppState(): AppState {
  const state = useContext(AppStateContext)
  if (!state) throw new Error('useAppState must be used inside AppStateProvider')
  return state
}
