import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { BetFilters } from '../api/types'
import { AppStateContext, DEFAULT_FIXTURE_FILTERS, OPERATOR_KEY } from './appState'

function readOperator(): string {
  try {
    return window.sessionStorage.getItem(OPERATOR_KEY) ?? ''
  } catch {
    return ''
  }
}

/** Operator name (kept in sessionStorage) and list filters that survive switching tabs. */
export function AppStateProvider({ children }: { children: ReactNode }) {
  const [operatorName, setOperatorName] = useState(readOperator)
  const [fixtureFilters, setFixtureFilters] = useState(DEFAULT_FIXTURE_FILTERS)
  const [betFilters, setBetFilters] = useState<BetFilters>({})

  useEffect(() => {
    try {
      if (operatorName) window.sessionStorage.setItem(OPERATOR_KEY, operatorName)
      else window.sessionStorage.removeItem(OPERATOR_KEY)
    } catch {
      // Storage blocked (e.g. privacy mode): keep the name in memory only.
    }
  }, [operatorName])

  const value = useMemo(
    () => ({
      operatorName,
      setOperatorName,
      fixtureFilters,
      setFixtureFilters,
      betFilters,
      setBetFilters,
    }),
    [operatorName, fixtureFilters, betFilters],
  )
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}
