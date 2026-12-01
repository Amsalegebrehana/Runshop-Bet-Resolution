import { Box, Button, Typography } from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import { useFixtures } from '../../api/queries'
import { DEFAULT_FIXTURE_FILTERS, useAppState } from '../../app/appState'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { FixtureDrawer } from '../resolution/FixtureDrawer'
import { FixtureFilters } from './FixtureFilters'
import { SportGroup } from './SportGroup'
import { SPORTS } from './sports'

export function FixturesPage() {
  const { fixtureFilters: filters, setFixtureFilters } = useAppState()
  const [searchParams, setSearchParams] = useSearchParams()
  const openId = Number(searchParams.get('fixture')) || null

  const query = useFixtures({
    status: filters.status === 'all' ? undefined : filters.status,
    q: filters.q.trim() || undefined,
  })

  const open = (id: number) => setSearchParams({ fixture: String(id) })
  const close = () => setSearchParams({})
  const toggle = (sport: (typeof SPORTS)[number]['sport']) =>
    setFixtureFilters({
      ...filters,
      collapsed: filters.collapsed.includes(sport)
        ? filters.collapsed.filter((s) => s !== sport)
        : [...filters.collapsed, sport],
    })

  let body
  if (query.isPending) {
    body = <LoadingState />
  } else if (query.isError) {
    body = <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  } else if (query.data.length === 0) {
    body = (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Typography color="text.secondary" gutterBottom>
          No fixtures match
        </Typography>
        <Button onClick={() => setFixtureFilters(DEFAULT_FIXTURE_FILTERS)}>Reset filters</Button>
      </Box>
    )
  } else {
    const fixtures = query.data
    body = SPORTS.map(({ sport, label }) => {
      const group = fixtures.filter((f) => f.sport === sport)
      if (group.length === 0) return null
      return (
        <SportGroup
          key={sport}
          label={label}
          fixtures={group}
          expanded={!filters.collapsed.includes(sport)}
          openFixtureId={openId}
          onToggle={() => toggle(sport)}
          onOpen={open}
        />
      )
    })
  }

  return (
    <>
      <Typography variant="h5" component="h2" gutterBottom>
        Fixtures
      </Typography>
      <FixtureFilters filters={filters} onChange={setFixtureFilters} />
      {body}
      <FixtureDrawer fixtureId={openId} onClose={close} />
    </>
  )
}
