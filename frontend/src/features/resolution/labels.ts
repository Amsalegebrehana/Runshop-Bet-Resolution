import type { FirstToScore, FixtureSummary, InputField, SelectionView } from '../../api/types'

export function scoreUnit(summary: FixtureSummary): string {
  return summary.sport === 'cricket' ? 'runs' : 'goals'
}

export function fieldLabel(field: InputField, summary: FixtureSummary): string {
  switch (field) {
    case 'score':
      return 'Final score'
    case 'first_to_score':
      return 'First to score'
    case 'total_cards':
      return 'Total cards'
    case 'total_corners':
      return 'Total corners'
    case 'runs_20_inns1':
      return 'Runs at 20 overs – 1st innings'
    case 'runs_20_inns2':
      return 'Runs at 20 overs – 2nd innings'
    case 'position':
      return `${summary.runner ?? 'Runner'} finished`
  }
}

export function firstToScoreLabel(value: FirstToScore, summary: FixtureSummary): string {
  if (value === 'HOME') return summary.home ?? 'Home'
  if (value === 'AWAY') return summary.away ?? 'Away'
  return 'No goal'
}

export function selectionLabel(s: SelectionView): string {
  const pick = s.selection === s.market_name ? s.value : `${s.selection}${s.value ? ` ${s.value}` : ''}`
  return pick ? `${s.market_name} · ${pick}` : s.market_name
}
