import { CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { AppStateProvider } from './AppStateContext'
import { theme } from './theme'

export function Providers({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AppStateProvider>{children}</AppStateProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
