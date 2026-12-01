import { InputAdornment, TextField } from '@mui/material'
import PersonIcon from '@mui/icons-material/Person'
import { useAppState } from '../app/appState'

export function OperatorField({ showLabel = true }: { showLabel?: boolean }) {
  const { operatorName, setOperatorName } = useAppState()
  return (
    <TextField
      label={showLabel ? 'Operator' : undefined}
      placeholder="Your name"
      value={operatorName}
      onChange={(e) => setOperatorName(e.target.value)}
      onBlur={(e) => setOperatorName(e.target.value.trim())}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <PersonIcon fontSize="small" />
            </InputAdornment>
          ),
        },
        htmlInput: { maxLength: 100, 'aria-label': 'Operator name' },
      }}
      sx={{ bgcolor: 'background.paper', borderRadius: 1, width: 220 }}
    />
  )
}
