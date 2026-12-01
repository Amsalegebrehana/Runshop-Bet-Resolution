import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Collapse, List, ListItemButton, ListItemText, Paper } from '@mui/material'
import type { FixtureSummary } from '../../api/types'
import { FixtureRow } from './FixtureRow'

interface Props {
  label: string
  fixtures: FixtureSummary[]
  expanded: boolean
  openFixtureId: number | null
  onToggle: () => void
  onOpen: (id: number) => void
}

export function SportGroup({ label, fixtures, expanded, openFixtureId, onToggle, onOpen }: Props) {
  return (
    <Paper variant="outlined" sx={{ mb: 2 }} component="section" aria-label={label}>
      <ListItemButton onClick={onToggle} aria-expanded={expanded}>
        <ListItemText
          primary={`${label} (${fixtures.length})`}
          slotProps={{ primary: { sx: { fontWeight: 600 } } }}
        />
        {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
      </ListItemButton>
      <Collapse in={expanded} unmountOnExit>
        <List disablePadding>
          {fixtures.map((f) => (
            <FixtureRow
              key={f.fixture_id}
              fixture={f}
              selected={f.fixture_id === openFixtureId}
              onOpen={onOpen}
            />
          ))}
        </List>
      </Collapse>
    </Paper>
  )
}
