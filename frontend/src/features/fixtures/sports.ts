import type { Sport } from '../../api/types'

export const SPORTS: { sport: Sport; label: string }[] = [
  { sport: 'football', label: 'Football' },
  { sport: 'cricket', label: 'Cricket' },
  { sport: 'horse_racing', label: 'Horse racing' },
]

export const SPORT_LABEL: Record<Sport, string> = {
  football: 'Football',
  cricket: 'Cricket',
  horse_racing: 'Horse racing',
}
