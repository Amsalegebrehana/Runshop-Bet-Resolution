import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from './apiClient'
import type {
  BetFilters,
  BetRow,
  FixtureDetail,
  FixtureFilters,
  FixtureResult,
  FixtureSummary,
  HistoryEntry,
  Market,
  Trader,
  TraderPnl,
} from './types'

export const keys = {
  fixtures: (filters: FixtureFilters) => ['fixtures', filters] as const,
  fixture: (id: number) => ['fixture', id] as const,
  history: (id: number) => ['fixture', id, 'history'] as const,
  bets: (filters: BetFilters) => ['bets', filters] as const,
  traders: ['traders'] as const,
  markets: ['markets'] as const,
  traderPnl: ['traderPnl'] as const,
}

export function useFixtures(filters: FixtureFilters) {
  return useQuery({
    queryKey: keys.fixtures(filters),
    queryFn: ({ signal }) =>
      apiFetch<FixtureSummary[]>('/fixtures', { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  })
}

export function useFixture(id: number | null) {
  return useQuery({
    queryKey: keys.fixture(id ?? 0),
    queryFn: ({ signal }) => apiFetch<FixtureDetail>(`/fixtures/${id}`, { signal }),
    enabled: id !== null,
  })
}

export function useFixtureHistory(id: number | null) {
  return useQuery({
    queryKey: keys.history(id ?? 0),
    queryFn: ({ signal }) => apiFetch<HistoryEntry[]>(`/fixtures/${id}/history`, { signal }),
    enabled: id !== null,
  })
}

export function useBets(filters: BetFilters) {
  return useQuery({
    queryKey: keys.bets(filters),
    queryFn: ({ signal }) => apiFetch<BetRow[]>('/bets', { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  })
}

export function useTraders() {
  return useQuery({
    queryKey: keys.traders,
    queryFn: ({ signal }) => apiFetch<Trader[]>('/traders', { signal }),
    staleTime: Infinity,
  })
}

export function useMarkets() {
  return useQuery({
    queryKey: keys.markets,
    queryFn: ({ signal }) => apiFetch<Market[]>('/markets', { signal }),
    staleTime: Infinity,
  })
}

export function useTraderPnl() {
  return useQuery({
    queryKey: keys.traderPnl,
    queryFn: ({ signal }) => apiFetch<TraderPnl[]>('/traders/pnl', { signal }),
  })
}

function useOnFixtureChanged() {
  const client = useQueryClient()
  return (id: number, detail: FixtureDetail) => {
    client.setQueryData(keys.fixture(id), detail)
    void client.invalidateQueries({ queryKey: keys.history(id) })
    void client.invalidateQueries({ queryKey: ['fixtures'] })
    void client.invalidateQueries({ queryKey: ['bets'] })
    void client.invalidateQueries({ queryKey: keys.traderPnl })
  }
}

export function useResolveFixture(id: number) {
  const onChanged = useOnFixtureChanged()
  return useMutation({
    mutationFn: (body: { operator_name: string; result: FixtureResult }) =>
      apiFetch<FixtureDetail>(`/fixtures/${id}/result`, { method: 'PUT', body }),
    onSuccess: (detail) => onChanged(id, detail),
  })
}

export function useClearFixtureResult(id: number) {
  const onChanged = useOnFixtureChanged()
  return useMutation({
    mutationFn: (body: { operator_name: string }) =>
      apiFetch<FixtureDetail>(`/fixtures/${id}/result`, { method: 'DELETE', body }),
    onSuccess: (detail) => onChanged(id, detail),
  })
}
