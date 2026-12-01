import type { FixtureDetail } from '../../api/types'

export function savedMessage(detail: FixtureDetail, returnedToPending: number): string {
  const { settled_count: settled, bet_count: total } = detail.summary
  const parts = [`Settled ${settled} bets`, `${total - settled} pending`]
  if (returnedToPending > 0) parts.push(`${returnedToPending} returned to pending`)
  return parts.join(' · ')
}
