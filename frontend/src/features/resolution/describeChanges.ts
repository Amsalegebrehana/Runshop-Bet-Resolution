import type { HistoryEntry } from '../../api/types'

const SHORT: Record<string, string> = {
  home_score: 'home',
  away_score: 'away',
  first_to_score: 'first to score',
  total_cards: 'cards',
  total_corners: 'corners',
  runs_20_inns1: 'runs inns 1',
  runs_20_inns2: 'runs inns 2',
  position: 'position',
}

function show(value: unknown): string {
  return value === null || value === undefined ? '–' : String(value)
}

export function describeChanges(entry: HistoryEntry): string {
  if (entry.action === 'CLEAR') return 'Result cleared'
  const before = entry.old_inputs ?? {}
  const after = entry.new_inputs ?? {}
  const keys = Object.keys(SHORT).filter((k) => k in before || k in after)
  const changes = keys
    .filter((k) => show(before[k]) !== show(after[k]))
    .map((k) => `${SHORT[k]}: ${show(before[k])} → ${show(after[k])}`)
  return changes.join(', ') || 'No change'
}
