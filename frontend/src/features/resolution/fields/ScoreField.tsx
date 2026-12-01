import { FormLabel, Stack, Typography } from '@mui/material'
import { firstToScoreLabel, scoreUnit } from '../labels'
import { NumberInput } from './NumberInput'
import type { FieldProps } from './types'

export function ScoreField({ control, summary, disabled }: FieldProps) {
  return (
    <Stack spacing={0.5}>
      <FormLabel sx={{ fontSize: 14 }}>Final score ({scoreUnit(summary)})</FormLabel>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
        <NumberInput
          name="home_score"
          label={firstToScoreLabel('HOME', summary)}
          control={control}
          disabled={disabled}
          width={220}
        />
        <Typography sx={{ pt: 1 }}>–</Typography>
        <NumberInput
          name="away_score"
          label={firstToScoreLabel('AWAY', summary)}
          control={control}
          disabled={disabled}
          width={220}
        />
      </Stack>
    </Stack>
  )
}
