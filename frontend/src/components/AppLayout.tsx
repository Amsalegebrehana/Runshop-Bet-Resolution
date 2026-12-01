import { AppBar, Box, Container, Tab, Tabs, Toolbar, Typography } from '@mui/material'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { OperatorField } from './OperatorField'

const TABS = [
  { label: 'Fixtures', path: '/fixtures' },
  { label: 'Bets', path: '/bets' },
  { label: 'Trader P&L', path: '/pnl' },
]

export function AppLayout() {
  const { pathname } = useLocation()
  const current = TABS.find((t) => pathname.startsWith(t.path))?.path ?? false
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="sticky" color="primary" elevation={1}>
        <Toolbar sx={{ gap: 3 }}>
          <Typography variant="h6" component="h1" sx={{ whiteSpace: 'nowrap' }}>
            Runshop Bet Resolution
          </Typography>
          <Tabs
            value={current}
            textColor="inherit"
            slotProps={{ indicator: { style: { backgroundColor: 'white' } } }}
            sx={{ flexGrow: 1 }}
          >
            {TABS.map((t) => (
              <Tab key={t.path} label={t.label} value={t.path} component={Link} to={t.path} />
            ))}
          </Tabs>
          <OperatorField showLabel={false} />
        </Toolbar>
      </AppBar>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Outlet />
      </Container>
    </Box>
  )
}
