import { Alert, Button } from '@mui/material'
import { errorMessage } from '../api/apiClient'

export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      Could not load data: {errorMessage(error)}
    </Alert>
  )
}
