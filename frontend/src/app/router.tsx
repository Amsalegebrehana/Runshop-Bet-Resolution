import { Navigate, type RouteObject } from 'react-router-dom'
import { AppLayout } from '../components/AppLayout'
import { BetsPage } from '../features/bets/BetsPage'
import { FixturesPage } from '../features/fixtures/FixturesPage'
import { TraderPnlPage } from '../features/pnl/TraderPnlPage'

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/fixtures" replace /> },
      { path: 'fixtures', element: <FixturesPage /> },
      { path: 'bets', element: <BetsPage /> },
      { path: 'pnl', element: <TraderPnlPage /> },
      { path: '*', element: <Navigate to="/fixtures" replace /> },
    ],
  },
]
