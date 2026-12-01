import { Box, CircularProgress, Skeleton, Stack } from '@mui/material'

export function LoadingState({ variant = 'list' }: { variant?: 'list' | 'spinner' }) {
  if (variant === 'spinner') {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress aria-label="Loading" />
      </Box>
    )
  }
  return (
    <Stack spacing={1} aria-label="Loading" role="progressbar">
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} variant="rounded" height={44} />
      ))}
    </Stack>
  )
}
